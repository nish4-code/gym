<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\ExpenseCategory;
use App\Enums\InvoiceStatus;
use App\Http\Controllers\Controller;
use App\Models\AccessLog;
use App\Models\Announcement;
use App\Models\ChecklistRun;
use App\Models\ClassBooking;
use App\Models\ClassSession;
use App\Models\Expense;
use App\Models\GymClass;
use App\Models\Incident;
use App\Models\InventoryItem;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Membership;
use App\Models\Payment;
use App\Models\PosSale;
use App\Support\IncomeSummary;
use App\Support\TenantContext;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(): Response
    {
        $tenant = TenantContext::get();
        $user = auth()->user();
        $memberStats = null;
        $billingStats = null;
        $classStats = null;
        $accessStats = null;
        $operationsStats = null;
        $announcementStats = null;
        $financeStats = null;
        $incomeSummary = null;
        $monthlySeries = [];
        $attendanceSeries = [];
        $planDistribution = [];
        $expiringMembers = [];
        $pendingPaymentMembers = [];
        $absentMembers = [];
        $lowStockItems = [];

        if ($tenant?->hasModule('members')) {
            $today = now()->toDateString();
            $expiringLimit = now()->addDays(7)->toDateString();

            $expiringQuery = Membership::query()
                ->with(['member', 'plan'])
                ->where('status', '!=', 'cancelled')
                ->whereDate('ends_on', '>=', $today)
                ->whereDate('ends_on', '<=', $expiringLimit)
                ->orderBy('ends_on');

            $activeMembershipsQuery = Membership::query()
                ->where('status', '!=', 'cancelled')
                ->whereDate('ends_on', '>=', $today);

            $withMembershipCount = (clone $activeMembershipsQuery)
                ->distinct()
                ->count('member_id');

            $memberStats = [
                'total' => Member::count(),
                'active' => Member::where('status', 'active')->count(),
                'with_membership' => $withMembershipCount,
                'expiring' => (clone $expiringQuery)->count(),
                'new_this_month' => Member::query()
                    ->whereDate('joined_at', '>=', now()->startOfMonth()->toDateString())
                    ->count(),
            ];

            $expiringMembers = $expiringQuery
                ->limit(6)
                ->get()
                ->filter(fn (Membership $membership) => $membership->member !== null)
                ->map(fn (Membership $membership) => [
                    'membership_id' => $membership->id,
                    'member_id' => $membership->member->id,
                    'full_name' => $membership->member->fullName(),
                    'access_code' => $membership->member->access_code,
                    'plan_name' => $membership->plan?->name,
                    'ends_on' => $membership->ends_on->toDateString(),
                    'days_left' => $membership->daysLeft(),
                ])
                ->values()
                ->all();

            $planCounts = Membership::query()
                ->with('plan')
                ->where('status', '!=', 'cancelled')
                ->whereDate('ends_on', '>=', $today)
                ->get()
                ->groupBy(fn (Membership $m) => $m->plan?->name ?? 'Sin plan')
                ->map(fn ($group, $name) => [
                    'name' => $name,
                    'count' => $group->pluck('member_id')->unique()->count(),
                ])
                ->sortByDesc('count')
                ->values();

            $totalPlanMembers = max(1, (int) $planCounts->sum('count'));
            $planDistribution = $planCounts
                ->take(6)
                ->map(fn (array $row) => [
                    'name' => $row['name'],
                    'count' => $row['count'],
                    'percentage' => (int) round(($row['count'] / $totalPlanMembers) * 100),
                ])
                ->values()
                ->all();

            $threeDaysAgo = now()->subDays(3)->endOfDay();
            $activeMemberIds = (clone $activeMembershipsQuery)
                ->pluck('member_id')
                ->unique()
                ->values();

            if ($activeMemberIds->isNotEmpty()) {
                $lastVisits = AccessLog::query()
                    ->whereIn('member_id', $activeMemberIds)
                    ->where('granted', true)
                    ->where('direction', 'in')
                    ->select('member_id', DB::raw('MAX(checked_in_at) as last_visit'))
                    ->groupBy('member_id')
                    ->pluck('last_visit', 'member_id');

                $absentIds = $activeMemberIds->filter(function ($memberId) use ($lastVisits, $threeDaysAgo) {
                    $last = $lastVisits->get($memberId);

                    return ! $last || Carbon::parse($last)->lte($threeDaysAgo);
                })->take(12);

                if ($absentIds->isNotEmpty()) {
                    $absentMembers = Member::query()
                        ->whereIn('id', $absentIds)
                        ->where('status', 'active')
                        ->get()
                        ->map(function (Member $member) use ($lastVisits) {
                            $last = $lastVisits->get($member->id);
                            $daysAbsent = $last ? (int) Carbon::parse($last)->diffInDays(now()) : null;

                            return [
                                'member_id' => $member->id,
                                'full_name' => $member->fullName(),
                                'access_code' => $member->access_code,
                                'phone' => $member->phone,
                                'last_visit' => $last ? Carbon::parse($last)->toDateString() : null,
                                'days_absent' => $daysAbsent,
                            ];
                        })
                        ->sortByDesc(fn (array $item) => $item['days_absent'] ?? 999)
                        ->take(6)
                        ->values()
                        ->all();
                }
            }
        }

        if ($tenant?->hasModule('payments') && $user?->role->canViewBilling()) {
            $today = now()->toDateString();
            $monthStart = now()->startOfMonth();
            $unresolved = [InvoiceStatus::Paid->value, InvoiceStatus::Cancelled->value];

            $incomeSummary = IncomeSummary::current();

            $monthMembershipIncome = (int) $incomeSummary['month_memberships_cents'];
            $monthPosIncome = (int) $incomeSummary['month_pos_cents'];
            $monthExpenses = (int) Expense::query()
                ->whereDate('expense_date', '>=', $monthStart->toDateString())
                ->sum('amount_cents');
            $monthStaffExpenses = (int) Expense::query()
                ->where('category', ExpenseCategory::Staff->value)
                ->whereDate('expense_date', '>=', $monthStart->toDateString())
                ->sum('amount_cents');

            $financeStats = [
                'today_income_cents' => (int) $incomeSummary['today_total_cents'],
                'month_income_cents' => $monthMembershipIncome + $monthPosIncome,
                'month_memberships_cents' => $monthMembershipIncome,
                'month_pos_cents' => $monthPosIncome,
                'month_expenses_cents' => $monthExpenses,
                'month_staff_expenses_cents' => $monthStaffExpenses,
                'month_net_cents' => ($monthMembershipIncome + $monthPosIncome) - $monthExpenses,
            ];

            $monthNames = [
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

            $sixMonthsStart = now()->subMonths(5)->startOfMonth();
            $recentPayments = Payment::query()
                ->where('paid_at', '>=', $sixMonthsStart)
                ->get(['amount_cents', 'paid_at']);
            $recentSales = PosSale::query()
                ->where('sold_at', '>=', $sixMonthsStart)
                ->get(['total_cents', 'sold_at']);
            $recentExpenses = Expense::query()
                ->whereDate('expense_date', '>=', $sixMonthsStart->toDateString())
                ->get(['amount_cents', 'expense_date']);

            for ($offset = 5; $offset >= 0; $offset--) {
                $cursor = now()->subMonths($offset);
                $ym = $cursor->format('Y-m');

                $mMemberships = (int) $recentPayments
                    ->filter(fn (Payment $p) => $p->paid_at && $p->paid_at->format('Y-m') === $ym)
                    ->sum('amount_cents');
                $mPos = (int) $recentSales
                    ->filter(fn (PosSale $s) => $s->sold_at && $s->sold_at->format('Y-m') === $ym)
                    ->sum('total_cents');
                $mExpenses = (int) $recentExpenses
                    ->filter(fn (Expense $e) => $e->expense_date && $e->expense_date->format('Y-m') === $ym)
                    ->sum('amount_cents');
                $mIncome = $mMemberships + $mPos;

                $monthlySeries[] = [
                    'key' => $ym,
                    'label' => $monthNames[(int) $cursor->format('n')].' '.$cursor->format('y'),
                    'memberships_cents' => $mMemberships,
                    'pos_cents' => $mPos,
                    'income_cents' => $mIncome,
                    'expenses_cents' => $mExpenses,
                    'net_cents' => $mIncome - $mExpenses,
                ];
            }

            $pendingInvoices = Invoice::query()
                ->with('member')
                ->withSum('payments', 'amount_cents')
                ->whereNotIn('status', $unresolved)
                ->orderBy('due_date')
                ->limit(25)
                ->get();

            $pendingPaymentMembers = $pendingInvoices
                ->filter(fn (Invoice $invoice) => $invoice->member !== null && $invoice->amount_cents > (int) ($invoice->payments_sum_amount_cents ?? 0))
                ->groupBy('member_id')
                ->map(function ($group) use ($today) {
                    $first = $group->first();
                    $balance = (int) $group->sum(fn (Invoice $inv) => max(0, $inv->amount_cents - (int) ($inv->payments_sum_amount_cents ?? 0)));
                    $isOverdue = $group->contains(fn (Invoice $inv) => $inv->due_date->toDateString() < $today);

                    return [
                        'member_id' => $first->member->id,
                        'full_name' => $first->member->fullName(),
                        'access_code' => $first->member->access_code,
                        'invoice_id' => $first->id,
                        'invoice_number' => $first->number,
                        'due_date' => $first->due_date->toDateString(),
                        'pending_balance_cents' => $balance,
                        'is_overdue' => $isOverdue,
                    ];
                })
                ->sortByDesc('pending_balance_cents')
                ->take(6)
                ->values()
                ->all();

            $billingStats = [
                'pending_cents' => (int) Invoice::query()
                    ->whereNotIn('status', $unresolved)
                    ->whereDate('due_date', '>=', $today)
                    ->sum('amount_cents'),
                'overdue_cents' => (int) Invoice::query()
                    ->whereNotIn('status', $unresolved)
                    ->whereDate('due_date', '<', $today)
                    ->sum('amount_cents'),
                'overdue_count' => Invoice::query()
                    ->whereNotIn('status', $unresolved)
                    ->whereDate('due_date', '<', $today)
                    ->count(),
                'collected_cents' => $monthMembershipIncome,
                'total' => Invoice::count(),
            ];
        }

        if ($tenant?->hasModule('classes') && $user?->role->canViewClasses()) {
            $todayStart = now()->startOfDay()->toDateTimeString();
            $todayEnd = now()->endOfDay()->toDateTimeString();
            $todaySessions = ClassSession::query()
                ->whereBetween('starts_at', [$todayStart, $todayEnd])
                ->where('status', 'scheduled');

            $capacity = (int) (clone $todaySessions)->sum('capacity');
            $reserved = ClassBooking::query()
                ->whereIn('status', ['booked', 'attended'])
                ->whereHas('session', fn ($query) => $query->whereBetween('starts_at', [$todayStart, $todayEnd]))
                ->count();

            $classStats = [
                'today_sessions' => (clone $todaySessions)->count(),
                'today_bookings' => $reserved,
                'occupancy' => $capacity > 0 ? min(100, (int) round(($reserved / $capacity) * 100)) : 0,
                'week_sessions' => ClassSession::query()
                    ->whereBetween('starts_at', [$todayStart, now()->addDays(7)->endOfDay()->toDateTimeString()])
                    ->where('status', 'scheduled')
                    ->count(),
                'active_classes' => GymClass::where('is_active', true)->count(),
            ];
        }

        if ($tenant?->hasModule('access') && $user?->role->canViewAccess()) {
            $todayStart = now()->startOfDay()->toDateTimeString();
            $todayEnd = now()->endOfDay()->toDateTimeString();

            $accessStats = [
                'today_granted' => AccessLog::query()
                    ->whereBetween('checked_in_at', [$todayStart, $todayEnd])
                    ->where('granted', true)
                    ->where('direction', 'in')
                    ->count(),
                'today_denied' => AccessLog::query()
                    ->whereBetween('checked_in_at', [$todayStart, $todayEnd])
                    ->where('granted', false)
                    ->count(),
                'unique_members' => AccessLog::query()
                    ->whereBetween('checked_in_at', [$todayStart, $todayEnd])
                    ->where('granted', true)
                    ->distinct()
                    ->count('member_id'),
                'last_entry' => AccessLog::query()
                    ->whereBetween('checked_in_at', [$todayStart, $todayEnd])
                    ->where('direction', 'in')
                    ->where('granted', true)
                    ->latest('checked_in_at')
                    ->first()?->checked_in_at?->toIso8601String(),
            ];

            $fourteenDaysAgo = now()->subDays(13)->startOfDay();
            $logs14 = AccessLog::query()
                ->where('checked_in_at', '>=', $fourteenDaysAgo)
                ->where('granted', true)
                ->where('direction', 'in')
                ->get(['checked_in_at']);

            $dayNames = ['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'];

            for ($offset = 13; $offset >= 0; $offset--) {
                $day = now()->subDays($offset);
                $dateStr = $day->toDateString();
                $count = $logs14->filter(fn (AccessLog $log) => $log->checked_in_at && $log->checked_in_at->toDateString() === $dateStr)->count();

                $attendanceSeries[] = [
                    'date' => $dateStr,
                    'label' => $day->format('d/m'),
                    'short_day' => $dayNames[(int) $day->dayOfWeek],
                    'count' => $count,
                ];
            }
        }

        if ($tenant?->hasModule('maintenance') && $user?->role->canViewIncidents()) {
            $operationsStats = [
                'open_incidents' => Incident::query()
                    ->whereIn('status', ['open', 'in_progress'])
                    ->count(),
                'critical_incidents' => Incident::query()
                    ->where('priority', 'critical')
                    ->whereIn('status', ['open', 'in_progress'])
                    ->count(),
                'low_stock' => InventoryItem::query()
                    ->whereColumn('stock', '<=', 'min_stock')
                    ->count(),
                'pending_checklists' => ChecklistRun::query()
                    ->where('status', 'pending')
                    ->whereDate('started_at', now()->toDateString())
                    ->count(),
            ];

            $lowStockItems = InventoryItem::query()
                ->whereColumn('stock', '<=', 'min_stock')
                ->orderBy('stock')
                ->limit(5)
                ->get(['id', 'name', 'stock', 'min_stock'])
                ->map(fn (InventoryItem $item) => [
                    'id' => $item->id,
                    'name' => $item->name,
                    'stock' => $item->stock,
                    'min_stock' => $item->min_stock,
                ])
                ->values()
                ->all();
        }

        if ($tenant?->hasModule('communication') && $user?->role->canViewAnnouncements()) {
            $announcementStats = [
                'published' => Announcement::query()
                    ->where('status', 'published')
                    ->count(),
                'pinned' => Announcement::query()
                    ->where('status', 'published')
                    ->where('pinned', true)
                    ->count(),
                'drafts' => Announcement::query()
                    ->where('status', 'draft')
                    ->count(),
                'latest' => Announcement::query()
                    ->where('status', 'published')
                    ->latest('published_at')
                    ->first()?->title,
            ];
        }

        return Inertia::render('tenant/dashboard', [
            'tenant' => $tenant?->load('plan'),
            'user' => $user ? [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role->value,
                'role_label' => $user->role->label(),
                'permissions' => [
                    'manage_team' => $user->role->canManageTeam(),
                    'assign_roles' => $user->role->canAssignRoles(),
                    'view_members' => $user->role->canViewMembers(),
                    'manage_members' => $user->role->canManageMembers(),
                    'delete_members' => $user->role->canDeleteMembers(),
                    'manage_membership_plans' => $user->role->canManageMembershipPlans(),
                    'view_billing' => $user->role->canViewBilling(),
                    'manage_billing' => $user->role->canManageBilling(),
                    'delete_invoices' => $user->role->canDeleteInvoices(),
                    'manage_cash' => $user->role->canManageCash(),
                    'close_cash' => $user->role->canCloseCash(),
                    'view_classes' => $user->role->canViewClasses(),
                    'manage_classes' => $user->role->canManageClasses(),
                    'manage_bookings' => $user->role->canManageBookings(),
                    'manage_attendance' => $user->role->canManageAttendance(),
                    'view_access' => $user->role->canViewAccess(),
                    'manage_access' => $user->role->canManageAccess(),
                    'view_reports' => $user->role->canViewReports(),
                    'view_incidents' => $user->role->canViewIncidents(),
                    'manage_incidents' => $user->role->canManageIncidents(),
                    'view_inventory' => $user->role->canViewInventory(),
                    'manage_inventory' => $user->role->canManageInventory(),
                    'view_checklists' => $user->role->canViewChecklists(),
                    'manage_checklists' => $user->role->canManageChecklists(),
                    'view_announcements' => $user->role->canViewAnnouncements(),
                    'manage_announcements' => $user->role->canManageAnnouncements(),
                ],
            ] : null,
            'memberStats' => $memberStats,
            'billingStats' => $billingStats,
            'financeStats' => $financeStats,
            'incomeSummary' => $incomeSummary,
            'monthlySeries' => $monthlySeries,
            'attendanceSeries' => $attendanceSeries,
            'planDistribution' => $planDistribution,
            'expiringMembers' => $expiringMembers,
            'pendingPaymentMembers' => $pendingPaymentMembers,
            'absentMembers' => $absentMembers,
            'lowStockItems' => $lowStockItems,
            'classStats' => $classStats,
            'accessStats' => $accessStats,
            'operationsStats' => $operationsStats,
            'announcementStats' => $announcementStats,
            'modules' => config('tenancy.modules'),
        ]);
    }
}
