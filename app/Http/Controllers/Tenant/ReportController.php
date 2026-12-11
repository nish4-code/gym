<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\BookingStatus;
use App\Enums\ExpenseCategory;
use App\Enums\InvoiceStatus;
use App\Http\Controllers\Controller;
use App\Models\AccessLog;
use App\Models\ClassBooking;
use App\Models\ClassSession;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Membership;
use App\Models\Payment;
use App\Models\PosSale;
use App\Support\AuditLogger;
use App\Support\ReportBuilder;
use App\Support\SimpleXlsxWriter;
use App\Support\TenantContext;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $tenant = TenantContext::get();

        abort_unless($user->role->canViewReports(), 403);

        $mode = $request->string('mode')->toString() === 'year' ? 'year' : 'month';
        $year = (int) $request->integer('year', now()->year);
        if ($year < 2020 || $year > now()->year + 2) {
            $year = now()->year;
        }

        if ($mode === 'year') {
            $period = (string) $year;
            $start = Carbon::create($year, 1, 1)->startOfDay();
            $end = Carbon::create($year, 12, 31)->endOfDay();
            $periodLabel = "Año {$year}";
        } else {
            [$period, $start, $end] = $this->period($request);
            $year = $start->year;
            $periodLabel = ucfirst($start->copy()->locale('es')->translatedFormat('F Y'));
        }

        $showMembers = $tenant?->hasModule('members') ?? false;
        $showBilling = ($tenant?->hasModule('payments') ?? false) && $user->role->canViewBilling();
        $showClasses = ($tenant?->hasModule('classes') ?? false) && $user->role->canViewClasses();
        $showAccess = ($tenant?->hasModule('access') ?? false) && $user->role->canViewAccess();

        $memberStats = $showMembers ? $this->memberStats($start, $end) : null;
        $billingStats = $showBilling ? $this->billingStats($start, $end) : null;
        $classStats = $showClasses ? $this->classStats($start, $end) : null;
        $accessStats = $showAccess ? $this->accessStats($start, $end) : null;
        $topClasses = $showClasses ? $this->topClasses($start, $end) : [];

        $from = $request->string('from')->toString() ?: now()->startOfMonth()->toDateString();
        $to = $request->string('to')->toString() ?: now()->toDateString();

        return Inertia::render('tenant/reports/index', [
            'mode' => $mode,
            'year' => $year,
            'years' => collect(range(now()->year - 2, now()->year + 1))->reverse()->values()->all(),
            'period' => [
                'value' => $period,
                'label' => $periodLabel,
            ],
            'periods' => $this->periods(),
            'filters' => [
                'from' => $from,
                'to' => $to,
            ],
            'catalog' => ReportBuilder::availableTypes($showBilling, $showMembers, $showAccess),
            'memberStats' => $memberStats,
            'billingStats' => $billingStats,
            'classStats' => $classStats,
            'accessStats' => $accessStats,
            'topClasses' => $topClasses,
            'series' => $mode === 'year'
                ? $this->annualSeries($year, $showBilling, $showMembers, $showAccess)
                : $this->series($showBilling, $showMembers, $showAccess),
            'alerts' => $this->alerts($showBilling, $showClasses, $showAccess),
            'show_members' => $showMembers,
            'show_billing' => $showBilling,
            'show_classes' => $showClasses,
            'show_access' => $showAccess,
        ]);
    }

    public function export(Request $request): StreamedResponse|HttpResponse
    {
        $user = $request->user();
        $tenant = TenantContext::get();

        abort_unless($user->role->canViewReports(), 403);

        $type = $request->string('type')->toString();

        if ($type !== '') {
            $format = $request->string('format')->toString() === 'excel' ? 'excel' : 'pdf';
            $this->authorizeReportType($type, $tenant, $user);

            $fromInput = $request->string('from')->toString();
            $toInput = $request->string('to')->toString();

            $start = $fromInput !== '' ? Carbon::parse($fromInput)->startOfDay() : now()->startOfMonth()->startOfDay();
            $end = $toInput !== '' ? Carbon::parse($toInput)->endOfDay() : now()->endOfDay();

            if ($start->gt($end)) {
                [$start, $end] = [$end->copy()->startOfDay(), $start->copy()->endOfDay()];
            }

            $report = ReportBuilder::build($type, $start, $end);
            $filenameBase = 'reporte-'.$type.'-'.$start->format('Ymd').'-'.$end->format('Ymd');

            AuditLogger::log('reports.exported', null, [
                'type' => $type,
                'format' => $format,
                'from' => $start->toDateString(),
                'to' => $end->toDateString(),
                'rows' => count($report['rows']),
            ], $tenant);

            if ($format === 'pdf') {
                $pdf = Pdf::loadView('reports.pdf', [
                    'tenant' => $tenant,
                    'report' => $report,
                    'generatedAt' => now()->format('d/m/Y H:i'),
                ])->setPaper('a4', 'portrait');

                if ($request->boolean('download')) {
                    return $pdf->download($filenameBase.'.pdf');
                }

                return $pdf->stream($filenameBase.'.pdf');
            }

            return $this->exportExcel($report, $tenant?->name ?? 'Gimnasio', $filenameBase.'.xlsx');
        }

        abort_unless($tenant?->hasModule('payments') ?? false, 403);

        [$period, $start, $end] = $this->period($request);

        $payments = Payment::query()
            ->with(['member', 'invoice'])
            ->whereBetween('paid_at', [$start->toDateTimeString(), $end->toDateTimeString()])
            ->orderBy('paid_at')
            ->get();

        AuditLogger::log('reports.exported', null, [
            'period' => $period,
            'payments' => $payments->count(),
        ], TenantContext::get());

        return response()->streamDownload(function () use ($payments) {
            $handle = fopen('php://output', 'w');

            fputcsv($handle, [
                'Fecha',
                'Socio',
                'Documento',
                'Recibo',
                'Concepto',
                'Método',
                'Importe',
            ]);

            foreach ($payments as $payment) {
                fputcsv($handle, [
                    $payment->paid_at?->format('Y-m-d H:i'),
                    $payment->member?->fullName(),
                    $payment->member?->document_number,
                    $payment->invoice?->number,
                    $payment->invoice?->concept,
                    $payment->method->label(),
                    number_format($payment->amount_cents / 100, 2, '.', ''),
                ]);
            }

            fclose($handle);
        }, 'informe-'.$period.'.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    private function authorizeReportType(string $type, $tenant, $user): void
    {
        $billingTypes = ['income', 'expenses', 'balance', 'pos_sales', 'debtors'];

        if (in_array($type, $billingTypes, true)) {
            abort_unless(($tenant?->hasModule('payments') ?? false) && $user->role->canViewBilling(), 403);

            return;
        }

        if ($type === 'members') {
            abort_unless($tenant?->hasModule('members') ?? false, 403);

            return;
        }

        if ($type === 'attendance') {
            abort_unless(($tenant?->hasModule('access') ?? false) && $user->role->canViewAccess(), 403);

            return;
        }

        abort(404);
    }

    private function exportExcel(array $report, string $gymName, string $filename): HttpResponse
    {
        $binary = SimpleXlsxWriter::generate($report, $gymName, now()->format('d/m/Y H:i'));

        return response($binary, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
        ]);
    }

    private function memberStats(Carbon $start, Carbon $end): array
    {
        return [
            'new_members' => Member::query()
                ->whereBetween('joined_at', [$start->toDateString(), $end->toDateString()])
                ->count(),
            'active_members' => Member::where('status', 'active')->count(),
            'memberships_started' => Membership::query()
                ->whereBetween('starts_on', [$start->toDateString(), $end->toDateString()])
                ->count(),
            'expiring_memberships' => Membership::query()
                ->where('status', '!=', 'cancelled')
                ->whereDate('ends_on', '>=', now()->toDateString())
                ->whereDate('ends_on', '<=', now()->addDays(7)->toDateString())
                ->count(),
        ];
    }

    private function billingStats(Carbon $start, Carbon $end): array
    {
        $invoices = Invoice::query()
            ->withSum('payments', 'amount_cents')
            ->whereBetween('issue_date', [$start->toDateString(), $end->toDateString()])
            ->get();

        $pending = $invoices
            ->reject(fn (Invoice $invoice) => $invoice->status === InvoiceStatus::Cancelled)
            ->sum(fn (Invoice $invoice) => max(0, $invoice->amount_cents - (int) ($invoice->payments_sum_amount_cents ?? 0)));

        $collectedMemberships = (int) Payment::query()
            ->whereBetween('paid_at', [$start->toDateTimeString(), $end->toDateTimeString()])
            ->sum('amount_cents');
        $posIncome = (int) PosSale::query()
            ->whereBetween('sold_at', [$start->toDateTimeString(), $end->toDateTimeString()])
            ->sum('total_cents');
        $expenses = (int) Expense::query()
            ->whereBetween('expense_date', [$start->toDateString(), $end->toDateString()])
            ->sum('amount_cents');
        $staffExpenses = (int) Expense::query()
            ->where('category', ExpenseCategory::Staff->value)
            ->whereBetween('expense_date', [$start->toDateString(), $end->toDateString()])
            ->sum('amount_cents');

        return [
            'invoiced_cents' => (int) $invoices->sum('amount_cents'),
            'collected_cents' => $collectedMemberships + $posIncome,
            'memberships_collected_cents' => $collectedMemberships,
            'pos_collected_cents' => $posIncome,
            'expenses_cents' => $expenses,
            'staff_expenses_cents' => $staffExpenses,
            'net_cents' => ($collectedMemberships + $posIncome) - $expenses,
            'pending_cents' => (int) $pending,
            'invoices_count' => $invoices->count(),
        ];
    }

    private function classStats(Carbon $start, Carbon $end): array
    {
        $sessions = ClassSession::query()
            ->whereBetween('starts_at', [$start->toDateTimeString(), $end->toDateTimeString()]);

        $capacity = (int) (clone $sessions)->sum('capacity');
        $bookings = ClassBooking::query()
            ->whereIn('status', [BookingStatus::Booked->value, BookingStatus::Attended->value])
            ->whereHas('session', fn ($query) => $query->whereBetween('starts_at', [$start->toDateTimeString(), $end->toDateTimeString()]))
            ->count();
        $attended = ClassBooking::query()
            ->where('status', BookingStatus::Attended->value)
            ->whereHas('session', fn ($query) => $query->whereBetween('starts_at', [$start->toDateTimeString(), $end->toDateTimeString()]))
            ->count();
        $noShows = ClassBooking::query()
            ->where('status', BookingStatus::NoShow->value)
            ->whereHas('session', fn ($query) => $query->whereBetween('starts_at', [$start->toDateTimeString(), $end->toDateTimeString()]))
            ->count();
        $marked = $attended + $noShows;

        return [
            'sessions' => (clone $sessions)->count(),
            'bookings' => $bookings,
            'attended' => $attended,
            'no_shows' => $noShows,
            'capacity' => $capacity,
            'occupancy' => $capacity > 0 ? min(100, (int) round(($bookings / $capacity) * 100)) : 0,
            'attendance_rate' => $marked > 0 ? (int) round(($attended / $marked) * 100) : 0,
        ];
    }

    private function accessStats(Carbon $start, Carbon $end): array
    {
        $logs = AccessLog::query()
            ->whereBetween('checked_in_at', [$start->toDateTimeString(), $end->toDateTimeString()]);

        return [
            'entries' => (clone $logs)->where('granted', true)->where('direction', 'in')->count(),
            'denied' => (clone $logs)->where('granted', false)->count(),
            'unique_members' => (clone $logs)->distinct()->count('member_id'),
        ];
    }

    private function topClasses(Carbon $start, Carbon $end): array
    {
        return ClassBooking::query()
            ->join('class_sessions', 'class_bookings.class_session_id', '=', 'class_sessions.id')
            ->join('gym_classes', 'class_sessions.gym_class_id', '=', 'gym_classes.id')
            ->whereBetween('class_sessions.starts_at', [$start->toDateTimeString(), $end->toDateTimeString()])
            ->whereIn('class_bookings.status', [BookingStatus::Booked->value, BookingStatus::Attended->value])
            ->selectRaw(
                'gym_classes.name as name, COUNT(*) as bookings, SUM(CASE WHEN class_bookings.status = ? THEN 1 ELSE 0 END) as attended',
                [BookingStatus::Attended->value],
            )
            ->groupBy('gym_classes.name')
            ->orderByDesc('bookings')
            ->limit(5)
            ->get()
            ->map(fn ($row) => [
                'name' => $row->name,
                'bookings' => (int) $row->bookings,
                'attended' => (int) $row->attended,
            ])
            ->all();
    }

    private function series(bool $showBilling, bool $showMembers, bool $showAccess): array
    {
        $series = [];

        for ($offset = 5; $offset >= 0; $offset--) {
            $monthStart = now()->startOfMonth()->subMonths($offset);
            $monthEnd = $monthStart->copy()->endOfMonth();

            $series[] = [
                'label' => $monthStart->copy()->locale('es')->isoFormat('MMM'),
                'period' => $monthStart->format('Y-m'),
                'collected_cents' => $showBilling
                    ? (int) Payment::query()
                        ->whereBetween('paid_at', [$monthStart->toDateTimeString(), $monthEnd->toDateTimeString()])
                        ->sum('amount_cents')
                        + (int) PosSale::query()
                            ->whereBetween('sold_at', [$monthStart->toDateTimeString(), $monthEnd->toDateTimeString()])
                            ->sum('total_cents')
                    : null,
                'expenses_cents' => $showBilling
                    ? (int) Expense::query()
                        ->whereBetween('expense_date', [$monthStart->toDateString(), $monthEnd->toDateString()])
                        ->sum('amount_cents')
                    : null,
                'new_members' => $showMembers
                    ? Member::query()
                        ->whereBetween('joined_at', [$monthStart->toDateString(), $monthEnd->toDateString()])
                        ->count()
                    : null,
                'entries' => $showAccess
                    ? AccessLog::query()
                        ->whereBetween('checked_in_at', [$monthStart->toDateTimeString(), $monthEnd->toDateTimeString()])
                        ->where('granted', true)
                        ->count()
                    : null,
            ];
        }

        return $series;
    }

    private function annualSeries(int $year, bool $showBilling, bool $showMembers, bool $showAccess): array
    {
        $monthsEs = [
            1 => 'Ene',
            2 => 'Feb',
            3 => 'Mar',
            4 => 'Abr',
            5 => 'May',
            6 => 'Jun',
            7 => 'Jul',
            8 => 'Ago',
            9 => 'Sep',
            10 => 'Oct',
            11 => 'Nov',
            12 => 'Dic',
        ];

        $series = [];

        for ($month = 1; $month <= 12; $month++) {
            $monthStart = Carbon::create($year, $month, 1)->startOfDay();
            $monthEnd = $monthStart->copy()->endOfMonth();

            $collected = $showBilling
                ? (int) Payment::query()
                    ->whereBetween('paid_at', [$monthStart->toDateTimeString(), $monthEnd->toDateTimeString()])
                    ->sum('amount_cents')
                    + (int) PosSale::query()
                        ->whereBetween('sold_at', [$monthStart->toDateTimeString(), $monthEnd->toDateTimeString()])
                        ->sum('total_cents')
                : null;

            $expenses = $showBilling
                ? (int) Expense::query()
                    ->whereBetween('expense_date', [$monthStart->toDateString(), $monthEnd->toDateString()])
                    ->sum('amount_cents')
                : null;

            $series[] = [
                'label' => $monthsEs[$month],
                'period' => $monthStart->format('Y-m'),
                'collected_cents' => $collected,
                'expenses_cents' => $expenses,
                'net_cents' => $showBilling ? ($collected - $expenses) : null,
                'new_members' => $showMembers
                    ? Member::query()
                        ->whereBetween('joined_at', [$monthStart->toDateString(), $monthEnd->toDateString()])
                        ->count()
                    : null,
                'entries' => $showAccess
                    ? AccessLog::query()
                        ->whereBetween('checked_in_at', [$monthStart->toDateTimeString(), $monthEnd->toDateTimeString()])
                        ->where('granted', true)
                        ->count()
                    : null,
            ];
        }

        return $series;
    }

    private function alerts(bool $showBilling, bool $showClasses, bool $showAccess): array
    {
        $today = now()->toDateString();
        $expiring = Membership::query()
            ->with(['member', 'plan'])
            ->where('status', '!=', 'cancelled')
            ->whereDate('ends_on', '>=', $today)
            ->whereDate('ends_on', '<=', now()->addDays(7)->toDateString())
            ->orderBy('ends_on')
            ->get();

        $overdue = $showBilling
            ? Invoice::query()
                ->with(['member'])
                ->withSum('payments', 'amount_cents')
                ->whereNotIn('status', [InvoiceStatus::Paid->value, InvoiceStatus::Cancelled->value])
                ->whereDate('due_date', '<', $today)
                ->orderBy('due_date')
                ->get()
            : collect();

        $denied = $showAccess
            ? AccessLog::query()
                ->with('member')
                ->where('granted', false)
                ->whereBetween('checked_in_at', [now()->startOfDay()->toDateTimeString(), now()->endOfDay()->toDateTimeString()])
                ->latest('checked_in_at')
                ->take(5)
                ->get()
            : collect();

        $fullSessions = $showClasses
            ? ClassSession::query()
                ->with('gymClass')
                ->whereBetween('starts_at', [now()->startOfDay()->toDateTimeString(), now()->endOfDay()->toDateTimeString()])
                ->where('status', 'scheduled')
                ->withCount(['activeBookings as active_bookings_count'])
                ->get()
                ->filter(fn (ClassSession $session) => $session->active_bookings_count >= $session->capacity)
                ->take(5)
                ->values()
            : collect();

        return [
            'expiring' => [
                'count' => $expiring->count(),
                'items' => $expiring->take(5)->map(fn (Membership $membership) => [
                    'member' => $membership->member?->fullName(),
                    'plan' => $membership->plan?->name,
                    'ends_on' => $membership->ends_on?->toDateString(),
                ])->all(),
            ],
            'overdue' => [
                'count' => $overdue->count(),
                'amount_cents' => (int) $overdue->sum(fn (Invoice $invoice) => max(0, $invoice->amount_cents - (int) ($invoice->payments_sum_amount_cents ?? 0))),
                'items' => $overdue->take(5)->map(fn (Invoice $invoice) => [
                    'number' => $invoice->number,
                    'member' => $invoice->member?->fullName(),
                    'due_date' => $invoice->due_date?->toDateString(),
                    'balance_cents' => max(0, $invoice->amount_cents - (int) ($invoice->payments_sum_amount_cents ?? 0)),
                ])->all(),
            ],
            'denied' => [
                'count' => $denied->count(),
                'items' => $denied->map(fn (AccessLog $log) => [
                    'member' => $log->member?->fullName(),
                    'reason' => $log->reason,
                    'checked_in_at' => $log->checked_in_at?->toIso8601String(),
                ])->all(),
            ],
            'full_sessions' => [
                'count' => $fullSessions->count(),
                'items' => $fullSessions->map(fn (ClassSession $session) => [
                    'name' => $session->gymClass?->name,
                    'starts_at' => $session->starts_at->toIso8601String(),
                    'capacity' => $session->capacity,
                ])->all(),
            ],
        ];
    }

    private function periods(): array
    {
        $periods = [];

        for ($offset = 0; $offset <= 11; $offset++) {
            $date = now()->startOfMonth()->subMonths($offset);

            $periods[] = [
                'value' => $date->format('Y-m'),
                'label' => $date->copy()->locale('es')->translatedFormat('F Y'),
            ];
        }

        return $periods;
    }

    private function period(Request $request): array
    {
        $period = $request->string('period')->toString();

        if (! preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $period)) {
            $period = now()->format('Y-m');
        }

        $start = Carbon::createFromFormat('Y-m', $period)->startOfMonth();

        return [$period, $start, $start->copy()->endOfMonth()];
    }
}
