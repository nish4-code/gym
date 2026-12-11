<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\AccessDirection;
use App\Enums\DocumentType;
use App\Enums\InvoiceStatus;
use App\Enums\MembershipStatus;
use App\Enums\MemberStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\StoreMemberRequest;
use App\Http\Requests\Tenant\UpdateMemberRequest;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Membership;
use App\Models\MembershipPlan;
use App\Models\User;
use App\Support\AuditLogger;
use App\Support\InvoiceIssuer;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MemberController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Member::class);

        $search = $request->string('search')->toString();
        $status = $request->string('status')->toString();
        $segment = $request->string('segment')->toString();

        $members = $this->filteredMembersQuery($search, $status, $segment)
            ->with([
                'activeMemberships.plan',
                'invoices' => fn ($query) => $query
                    ->whereIn('status', [InvoiceStatus::Pending->value, InvoiceStatus::Overdue->value])
                    ->withSum('payments', 'amount_cents'),
            ])
            ->withMax(
                ['accessLogs as last_attended_at' => fn ($query) => $query
                    ->where('granted', true)
                    ->where('direction', AccessDirection::In->value)],
                'checked_in_at',
            )
            ->orderByDesc('joined_at')
            ->orderByDesc('created_at')
            ->paginate(15)
            ->withQueryString();

        $usage = $this->usage();
        $retention = $this->retentionStats();

        return Inertia::render('tenant/members/index', [
            'members' => $members->through(fn (Member $member) => $this->summary($member, $request->user())),
            'filters' => [
                'search' => $search,
                'status' => $status,
                'segment' => $segment,
            ],
            'statuses' => $this->statusOptions(),
            'documentTypes' => $this->documentTypeOptions(),
            'plans' => $this->planOptions(),
            'companion_candidates' => Member::query()
                ->orderBy('last_name')
                ->orderBy('first_name')
                ->get(['id', 'first_name', 'last_name', 'document_number'])
                ->map(fn (Member $candidate) => [
                    'id' => $candidate->id,
                    'full_name' => $candidate->fullName(),
                    'document_number' => $candidate->document_number,
                ])
                ->values()
                ->all(),
            'today' => now()->toDateString(),
            'usage' => $usage,
            'retention' => $retention,
            'can_create' => $request->user()->can('create', Member::class) && $usage['can_add'],
            'can_manage_plans' => $request->user()->can('viewAny', MembershipPlan::class),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $this->authorize('viewAny', Member::class);

        $search = $request->string('search')->toString();
        $status = $request->string('status')->toString();
        $segment = $request->string('segment')->toString();

        $members = $this->filteredMembersQuery($search, $status, $segment)
            ->orderByDesc('joined_at')
            ->orderByDesc('created_at')
            ->get();

        AuditLogger::log('members.exported', null, [
            'count' => $members->count(),
            'search' => $search,
            'status' => $status,
            'segment' => $segment,
        ], TenantContext::get());

        return response()->streamDownload(function () use ($members) {
            $handle = fopen('php://output', 'w');

            fputcsv($handle, [
                'Código',
                'Nombre',
                'Apellidos',
                'Tipo documento',
                'Documento',
                'Correo',
                'Teléfono',
                'Estado',
                'Alta',
                'Descripción',
            ]);

            foreach ($members as $member) {
                fputcsv($handle, [
                    $member->access_code,
                    $member->first_name,
                    $member->last_name,
                    $member->document_type->label(),
                    $member->document_number,
                    $member->email,
                    $member->phone,
                    $member->status->label(),
                    $member->joined_at?->toDateString(),
                    $member->notes,
                ]);
            }

            fclose($handle);
        }, 'socios-'.now()->format('Y-m-d').'.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function create(Request $request): Response
    {
        $this->authorize('create', Member::class);

        return Inertia::render('tenant/members/create', [
            'plans' => $this->planOptions(),
            'statuses' => $this->statusOptions(),
            'documentTypes' => $this->documentTypeOptions(),
            'usage' => $this->usage(),
            'today' => now()->toDateString(),
        ]);
    }

    public function store(StoreMemberRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $companionIds = array_values(array_filter($data['companion_member_ids'] ?? []));
        $newCompanionsData = $data['new_companions'] ?? [];

        [$member, $companionsCount] = DB::transaction(function () use ($data, $companionIds, $newCompanionsData) {
            $member = Member::create([
                'first_name' => $data['first_name'],
                'last_name' => $data['last_name'],
                'document_type' => $data['document_type'],
                'document_number' => $data['document_number'],
                'email' => $data['email'] ?? null,
                'phone' => $data['phone'] ?? null,
                'birthdate' => $data['birthdate'] ?? null,
                'gender' => $data['gender'] ?? null,
                'address' => $data['address'] ?? null,
                'emergency_contact_name' => $data['emergency_contact_name'] ?? null,
                'emergency_contact_phone' => $data['emergency_contact_phone'] ?? null,
                'notes' => $data['notes'] ?? null,
                'status' => $data['status'],
                'joined_at' => $data['joined_at'],
            ]);

            AuditLogger::log('member.created', $member, [
                'status' => $member->status->value,
                'document_number' => $member->document_number,
            ], TenantContext::get());

            $companionsCount = 0;

            if (! empty($data['membership_plan_id'])) {
                $plan = MembershipPlan::findOrFail($data['membership_plan_id']);
                $startsOn = Carbon::parse($data['starts_on']);
                $membership = $this->createMembership($member, $plan, $startsOn, null);

                $companions = count($companionIds) > 0
                    ? Member::whereIn('id', $companionIds)->get()
                    : collect();

                foreach ($newCompanionsData as $newCompanion) {
                    $createdCompanion = Member::create([
                        'first_name' => $newCompanion['first_name'],
                        'last_name' => $newCompanion['last_name'],
                        'document_type' => DocumentType::Dni->value,
                        'document_number' => $newCompanion['document_number'],
                        'phone' => $newCompanion['phone'] ?? null,
                        'status' => MemberStatus::Active->value,
                        'joined_at' => $data['joined_at'],
                    ]);

                    AuditLogger::log('member.created', $createdCompanion, [
                        'status' => $createdCompanion->status->value,
                        'document_number' => $createdCompanion->document_number,
                        'source' => 'promotion_companion',
                    ], TenantContext::get());

                    $companions->push($createdCompanion);
                }

                foreach ($companions as $companion) {
                    $companionMembership = Membership::create([
                        'member_id' => $companion->id,
                        'membership_plan_id' => $plan->id,
                        'parent_membership_id' => $membership->id,
                        'starts_on' => $membership->starts_on->toDateString(),
                        'ends_on' => $membership->ends_on->toDateString(),
                        'status' => MembershipStatus::Active->value,
                        'price_cents' => 0,
                        'notes' => "Incluido en {$plan->name} (titular: {$member->fullName()})",
                    ]);

                    if (! $companion->isActive()) {
                        $companion->update(['status' => MemberStatus::Active->value]);
                    }

                    AuditLogger::log('membership.created', $companionMembership, [
                        'member_id' => $companion->id,
                        'plan' => $plan->name,
                        'parent_membership_id' => $membership->id,
                        'starts_on' => $companionMembership->starts_on->toDateString(),
                        'ends_on' => $companionMembership->ends_on->toDateString(),
                    ], TenantContext::get());
                }

                if ($companions->isNotEmpty()) {
                    $invoice = Invoice::where('membership_id', $membership->id)->first();
                    if ($invoice) {
                        $names = collect([$member->fullName(), ...$companions->map(fn (Member $item) => $item->fullName())->all()])->implode(' + ');
                        $invoice->update([
                            'concept' => "Membresía {$plan->name} ({$names})",
                        ]);
                    }
                    $companionsCount = $companions->count();
                }
            }

            return [$member, $companionsCount];
        });

        $message = $companionsCount > 0
            ? 'Clientes registrados con promoción y un único recibo.'
            : 'Cliente registrado correctamente.';

        return redirect("/app/members/{$member->id}")
            ->with('success', $message);
    }

    public function show(Request $request, Member $member): Response
    {
        $this->authorize('view', $member);

        $member->load([
            'memberships' => fn ($query) => $query
                ->with(['plan', 'parentMembership.member', 'companionMemberships.member'])
                ->orderByDesc('starts_on'),
            'invoices' => fn ($query) => $query
                ->whereIn('status', [InvoiceStatus::Pending->value, InvoiceStatus::Overdue->value])
                ->withSum('payments', 'amount_cents'),
        ]);
        $current = $member->memberships->first(fn (Membership $membership) => $membership->isCurrent());
        $lastMembership = $member->memberships
            ->first(fn (Membership $membership) => $membership->status !== MembershipStatus::Cancelled);
        $actor = $request->user();
        $monthParam = $request->string('month')->toString();

        return Inertia::render('tenant/members/show', [
            'member' => [
                ...$this->summary($member, $actor),
                'birthdate' => $member->birthdate?->toDateString(),
                'gender' => $member->gender,
                'address' => $member->address,
                'emergency_contact_name' => $member->emergency_contact_name,
                'emergency_contact_phone' => $member->emergency_contact_phone,
                'notes' => $member->notes,
                'created_at' => $member->created_at,
            ],
            'current_membership' => $current ? $this->membershipData($current) : null,
            'last_membership' => $lastMembership ? $this->membershipData($lastMembership) : null,
            'history' => $member->memberships->map(fn (Membership $membership) => $this->membershipData($membership)),
            'attendance_calendar' => $this->attendanceCalendar($member, $monthParam),
            'plans' => $this->planOptions(),
            'companion_candidates' => Member::query()
                ->where('id', '!=', $member->id)
                ->orderBy('last_name')
                ->orderBy('first_name')
                ->get(['id', 'first_name', 'last_name', 'document_number'])
                ->map(fn (Member $candidate) => [
                    'id' => $candidate->id,
                    'full_name' => $candidate->fullName(),
                    'document_number' => $candidate->document_number,
                ])
                ->values()
                ->all(),
            'can_update' => $actor->can('update', $member),
            'can_delete' => $actor->can('delete', $member),
            'can_manage_memberships' => $actor->can('update', $member),
            'can_manage_plans' => $actor->can('viewAny', MembershipPlan::class),
            'can_view_billing' => $actor->can('viewAny', Invoice::class)
                && (TenantContext::get()?->hasModule('payments') ?? false),
            'default_starts_on' => $current
                ? $current->ends_on->copy()->addDay()->toDateString()
                : now()->toDateString(),
        ]);
    }

    public function edit(Request $request, Member $member): Response
    {
        $this->authorize('update', $member);

        return Inertia::render('tenant/members/edit', [
            'member' => [
                'id' => $member->id,
                'first_name' => $member->first_name,
                'last_name' => $member->last_name,
                'full_name' => $member->fullName(),
                'access_code' => $member->access_code,
                'document_type' => $member->document_type->value,
                'document_number' => $member->document_number,
                'email' => $member->email,
                'phone' => $member->phone,
                'birthdate' => $member->birthdate?->toDateString(),
                'gender' => $member->gender,
                'address' => $member->address,
                'emergency_contact_name' => $member->emergency_contact_name,
                'emergency_contact_phone' => $member->emergency_contact_phone,
                'notes' => $member->notes,
                'status' => $member->status->value,
                'joined_at' => $member->joined_at?->toDateString(),
            ],
            'statuses' => $this->statusOptions(),
            'documentTypes' => $this->documentTypeOptions(),
        ]);
    }

    public function update(UpdateMemberRequest $request, Member $member): RedirectResponse
    {
        $data = $request->validated();
        $previousStatus = $member->status;

        $member->update($data);

        AuditLogger::log('member.updated', $member, [
            'status_from' => $previousStatus->value,
            'status_to' => $member->status->value,
        ], TenantContext::get());

        return redirect("/app/members/{$member->id}")
            ->with('success', 'Socio actualizado.');
    }

    public function toggleBlock(Member $member): RedirectResponse
    {
        $this->authorize('update', $member);

        $wasActive = $member->isActive();
        $nextStatus = $wasActive ? MemberStatus::Frozen : MemberStatus::Active;

        $member->update(['status' => $nextStatus->value]);

        AuditLogger::log($wasActive ? 'member.blocked' : 'member.unblocked', $member, [
            'full_name' => $member->fullName(),
            'status' => $nextStatus->value,
        ], TenantContext::get());

        $message = $wasActive
            ? "Acceso bloqueado para {$member->fullName()}. Seguirá en el sistema pero no podrá ingresar."
            : "Acceso desbloqueado para {$member->fullName()}.";

        return back()->with('success', $message);
    }

    public function destroy(Member $member): RedirectResponse
    {
        $this->authorize('delete', $member);

        $metadata = [
            'full_name' => $member->fullName(),
            'document_number' => $member->document_number,
        ];

        $member->delete();

        AuditLogger::log('member.removed', $member, $metadata, TenantContext::get());

        return redirect('/app/members')->with('success', 'Socio dado de baja.');
    }

    private function createMembership(Member $member, MembershipPlan $plan, Carbon $startsOn, ?string $notes): Membership
    {
        $startsOn = $startsOn->copy()->startOfDay();

        $membership = Membership::create([
            'member_id' => $member->id,
            'membership_plan_id' => $plan->id,
            'starts_on' => $startsOn->toDateString(),
            'ends_on' => $startsOn->copy()->addDays($plan->duration_days)->toDateString(),
            'status' => MembershipStatus::Active->value,
            'price_cents' => $plan->price_cents,
            'notes' => $notes,
        ]);

        AuditLogger::log('membership.created', $membership, [
            'member_id' => $member->id,
            'plan' => $plan->name,
            'starts_on' => $membership->starts_on->toDateString(),
            'ends_on' => $membership->ends_on->toDateString(),
        ], TenantContext::get());

        InvoiceIssuer::forMembership($membership);

        if (! $member->isActive()) {
            $member->update(['status' => MemberStatus::Active->value]);
        }

        return $membership;
    }

    private function summary(Member $member, User $actor): array
    {
        $current = $member->relationLoaded('activeMemberships')
            ? $member->activeMemberships->first()
            : $member->currentMembership();

        $lastAttendedAt = $member->getAttribute('last_attended_at')
            ? Carbon::parse($member->getAttribute('last_attended_at'))
            : null;
        $daysSinceAttendance = $lastAttendedAt
            ? (int) $lastAttendedAt->copy()->startOfDay()->diffInDays(now()->startOfDay())
            : null;
        $joinedDaysAgo = $member->joined_at
            ? (int) $member->joined_at->copy()->startOfDay()->diffInDays(now()->startOfDay())
            : 0;
        $isAbsentThreeDays = $member->isActive()
            && $current !== null
            && (($daysSinceAttendance !== null && $daysSinceAttendance >= 3)
                || ($daysSinceAttendance === null && $joinedDaysAgo >= 3));
        $isExpiringSoon = $current !== null && $current->daysLeft() <= 7;
        $pendingBalanceCents = $member->relationLoaded('invoices')
            ? (int) $member->invoices->sum(fn (Invoice $invoice) => max(0, $invoice->amount_cents - (int) ($invoice->payments_sum_amount_cents ?? 0)))
            : (int) $member->invoices()
                ->whereIn('status', [InvoiceStatus::Pending->value, InvoiceStatus::Overdue->value])
                ->withSum('payments', 'amount_cents')
                ->get()
                ->sum(fn (Invoice $invoice) => max(0, $invoice->amount_cents - (int) ($invoice->payments_sum_amount_cents ?? 0)));

        return [
            'id' => $member->id,
            'first_name' => $member->first_name,
            'last_name' => $member->last_name,
            'full_name' => $member->fullName(),
            'access_code' => $member->access_code,
            'document_type' => $member->document_type->value,
            'document_type_label' => $member->document_type->label(),
            'document_number' => $member->document_number,
            'email' => $member->email,
            'phone' => $member->phone,
            'notes' => $member->notes,
            'pending_balance_cents' => $pendingBalanceCents,
            'status' => $member->status->value,
            'status_label' => $member->status->label(),
            'joined_at' => $member->joined_at?->toDateString(),
            'last_attended_at' => $lastAttendedAt?->toIso8601String(),
            'days_since_attendance' => $daysSinceAttendance,
            'is_absent_3_days' => $isAbsentThreeDays,
            'is_expiring_soon' => $isExpiringSoon,
            'current_membership' => $current ? $this->membershipData($current) : null,
            'can_update' => $actor->can('update', $member),
            'can_delete' => $actor->can('delete', $member),
        ];
    }

    private function filteredMembersQuery(string $search, string $status, string $segment)
    {
        $today = now()->toDateString();
        $expiringLimit = now()->addDays(7)->toDateString();
        $recentCutoff = now()->subDays(2)->startOfDay()->toDateTimeString();
        $threeDaysAgoDate = now()->subDays(3)->toDateString();

        return Member::query()
            ->when($search, function ($query) use ($search) {
                $query->where(function ($query) use ($search) {
                    $query->where('first_name', 'like', "%{$search}%")
                        ->orWhere('last_name', 'like', "%{$search}%")
                        ->orWhere('document_number', 'like', "%{$search}%")
                        ->orWhere('access_code', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%")
                        ->orWhere('notes', 'like', "%{$search}%");
                });
            })
            ->when($status, fn ($query) => $query->where('status', $status))
            ->when($segment === 'absent_3_days', function ($query) use ($today, $recentCutoff, $threeDaysAgoDate) {
                $query->where('status', MemberStatus::Active->value)
                    ->whereHas('memberships', fn ($sub) => $sub
                        ->where('status', '!=', MembershipStatus::Cancelled->value)
                        ->whereDate('ends_on', '>=', $today))
                    ->whereDoesntHave('accessLogs', fn ($sub) => $sub
                        ->where('granted', true)
                        ->where('direction', AccessDirection::In->value)
                        ->where('checked_in_at', '>=', $recentCutoff))
                    ->where(function ($sub) use ($threeDaysAgoDate) {
                        $sub->whereHas('accessLogs', fn ($logs) => $logs
                            ->where('granted', true)
                            ->where('direction', AccessDirection::In->value))
                            ->orWhereDate('joined_at', '<=', $threeDaysAgoDate);
                    });
            })
            ->when($segment === 'expiring_soon', function ($query) use ($today, $expiringLimit) {
                $query->whereHas('memberships', fn ($sub) => $sub
                    ->where('status', '!=', MembershipStatus::Cancelled->value)
                    ->whereDate('ends_on', '>=', $today)
                    ->whereDate('ends_on', '<=', $expiringLimit))
                    ->whereDoesntHave('memberships', fn ($sub) => $sub
                        ->where('status', '!=', MembershipStatus::Cancelled->value)
                        ->whereDate('ends_on', '>', $expiringLimit));
            })
            ->when($segment === 'expired', function ($query) use ($today) {
                $query->whereDoesntHave('memberships', fn ($sub) => $sub
                    ->where('status', '!=', MembershipStatus::Cancelled->value)
                    ->whereDate('ends_on', '>=', $today));
            })
            ->when($segment === 'active_recent', function ($query) use ($recentCutoff) {
                $query->whereHas('accessLogs', fn ($sub) => $sub
                    ->where('granted', true)
                    ->where('direction', AccessDirection::In->value)
                    ->where('checked_in_at', '>=', $recentCutoff));
            })
            ->when($segment === 'with_debt', function ($query) {
                $query->whereHas('invoices', fn ($sub) => $sub
                    ->whereIn('status', [InvoiceStatus::Pending->value, InvoiceStatus::Overdue->value]));
            });
    }

    private function retentionStats(): array
    {
        return [
            'absent_3_days' => $this->filteredMembersQuery('', '', 'absent_3_days')->count(),
            'expiring_soon' => $this->filteredMembersQuery('', '', 'expiring_soon')->count(),
            'expired' => $this->filteredMembersQuery('', '', 'expired')->count(),
            'active_recent' => $this->filteredMembersQuery('', '', 'active_recent')->count(),
            'with_debt' => $this->filteredMembersQuery('', '', 'with_debt')->count(),
        ];
    }

    private function attendanceCalendar(Member $member, string $monthParam): array
    {
        $monthDate = preg_match('/^\d{4}-\d{2}$/', $monthParam)
            ? Carbon::createFromFormat('Y-m', $monthParam)->startOfMonth()
            : now()->startOfMonth();

        $start = $monthDate->copy()->startOfMonth();
        $end = $monthDate->copy()->endOfMonth();
        $today = now()->startOfDay();

        $logsByDate = $member->accessLogs()
            ->with('session.gymClass')
            ->whereBetween('checked_in_at', [$start->toDateTimeString(), $end->toDateTimeString()])
            ->orderBy('checked_in_at')
            ->get()
            ->groupBy(fn ($log) => $log->checked_in_at->toDateString());

        $validMemberships = $member->memberships
            ->filter(fn (Membership $membership) => $membership->status !== MembershipStatus::Cancelled);

        $monthsEs = [
            1 => 'Enero',
            2 => 'Febrero',
            3 => 'Marzo',
            4 => 'Abril',
            5 => 'Mayo',
            6 => 'Junio',
            7 => 'Julio',
            8 => 'Agosto',
            9 => 'Septiembre',
            10 => 'Octubre',
            11 => 'Noviembre',
            12 => 'Diciembre',
        ];

        $days = [];
        $attendedDays = 0;
        $missedDays = 0;
        $deniedDays = 0;

        for ($cursor = $start->copy(); $cursor->lte($end); $cursor->addDay()) {
            $dateString = $cursor->toDateString();
            $dayLogs = $logsByDate->get($dateString, collect());

            $hasGrantedIn = $dayLogs->contains(
                fn ($log) => $log->granted && $log->direction === AccessDirection::In,
            );
            $hasDenied = $dayLogs->contains(fn ($log) => ! $log->granted);
            $coveredByPlan = $validMemberships->contains(
                fn (Membership $membership) => $cursor->betweenIncluded(
                    $membership->starts_on->copy()->startOfDay(),
                    $membership->ends_on->copy()->startOfDay(),
                ),
            );

            if ($hasGrantedIn) {
                $status = 'attended';
                $attendedDays++;
            } elseif ($hasDenied) {
                $status = 'denied';
                $deniedDays++;
            } elseif ($cursor->gt($today)) {
                $status = 'upcoming';
            } elseif ($coveredByPlan) {
                if ($cursor->equalTo($today)) {
                    $status = 'upcoming';
                } else {
                    $status = 'missed';
                    $missedDays++;
                }
            } else {
                $status = 'no_plan';
            }

            $days[] = [
                'date' => $dateString,
                'day' => $cursor->day,
                'weekday' => $cursor->dayOfWeekIso,
                'status' => $status,
                'is_today' => $cursor->equalTo($today),
                'covered_by_plan' => $coveredByPlan,
                'entries' => $dayLogs->map(fn ($log) => [
                    'id' => $log->id,
                    'time' => $log->checked_in_at->format('H:i'),
                    'direction' => $log->direction->value,
                    'direction_label' => $log->direction->label(),
                    'method_label' => $log->method->label(),
                    'granted' => (bool) $log->granted,
                    'reason' => $log->reason,
                    'class_name' => $log->session?->gymClass?->name,
                ])->values()->all(),
            ];
        }

        $evaluated = $attendedDays + $missedDays;
        $attendanceRate = $evaluated > 0 ? (int) round(($attendedDays / $evaluated) * 100) : 0;

        return [
            'month' => $start->format('Y-m'),
            'month_label' => ($monthsEs[$start->month] ?? $start->format('F')).' '.$start->year,
            'prev_month' => $start->copy()->subMonth()->format('Y-m'),
            'next_month' => $start->copy()->addMonth()->format('Y-m'),
            'current_month' => now()->format('Y-m'),
            'stats' => [
                'attended_days' => $attendedDays,
                'missed_days' => $missedDays,
                'denied_days' => $deniedDays,
                'attendance_rate' => $attendanceRate,
            ],
            'days' => $days,
        ];
    }

    private function membershipData(Membership $membership): array
    {
        $status = $membership->effectiveStatus();

        return [
            'id' => $membership->id,
            'membership_plan_id' => $membership->membership_plan_id,
            'plan_name' => $membership->plan?->name,
            'starts_on' => $membership->starts_on->toDateString(),
            'ends_on' => $membership->ends_on->toDateString(),
            'status' => $status->value,
            'status_label' => $status->label(),
            'price_cents' => $membership->price_cents,
            'days_left' => $membership->daysLeft(),
            'notes' => $membership->notes,
            'covered_by' => $membership->relationLoaded('parentMembership') && $membership->parentMembership?->member
                ? [
                    'id' => $membership->parentMembership->member->id,
                    'full_name' => $membership->parentMembership->member->fullName(),
                ]
                : null,
            'companions' => $membership->relationLoaded('companionMemberships')
                ? $membership->companionMemberships
                    ->filter(fn (Membership $item) => $item->member !== null)
                    ->map(fn (Membership $item) => [
                        'id' => $item->member->id,
                        'full_name' => $item->member->fullName(),
                    ])
                    ->values()
                    ->all()
                : [],
        ];
    }

    private function planOptions(): array
    {
        return MembershipPlan::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get()
            ->map(fn (MembershipPlan $plan) => [
                'id' => $plan->id,
                'name' => $plan->name,
                'description' => $plan->description,
                'price_cents' => $plan->price_cents,
                'duration_days' => $plan->duration_days,
                'included_members' => $plan->included_members ?? 1,
            ])
            ->all();
    }

    private function statusOptions(): array
    {
        return array_map(
            fn (MemberStatus $status) => ['value' => $status->value, 'label' => $status->label()],
            MemberStatus::cases(),
        );
    }

    private function documentTypeOptions(): array
    {
        return array_map(
            fn (DocumentType $type) => ['value' => $type->value, 'label' => $type->label()],
            DocumentType::cases(),
        );
    }

    private function usage(): array
    {
        $tenant = TenantContext::get();
        $total = Member::count();
        $active = Member::where('status', MemberStatus::Active->value)->count();
        $limit = $tenant?->plan?->max_members;

        return [
            'total' => $total,
            'active' => $active,
            'limit' => $limit,
            'can_add' => $limit === null || $total < $limit,
        ];
    }
}
