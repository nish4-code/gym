<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\InvoiceStatus;
use App\Http\Controllers\Controller;
use App\Models\AccessLog;
use App\Models\Announcement;
use App\Models\ChecklistRun;
use App\Models\ClassBooking;
use App\Models\ClassSession;
use App\Models\GymClass;
use App\Models\Incident;
use App\Models\InventoryItem;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Membership;
use App\Models\Payment;
use App\Support\TenantContext;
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

        if ($tenant?->hasModule('members')) {
            $today = now()->toDateString();

            $memberStats = [
                'total' => Member::count(),
                'active' => Member::where('status', 'active')->count(),
                'with_membership' => Membership::query()
                    ->where('status', '!=', 'cancelled')
                    ->whereDate('ends_on', '>=', $today)
                    ->distinct()
                    ->count('member_id'),
                'expiring' => Membership::query()
                    ->where('status', '!=', 'cancelled')
                    ->whereDate('ends_on', '>=', $today)
                    ->whereDate('ends_on', '<=', now()->addDays(7)->toDateString())
                    ->count(),
            ];
        }

        if ($tenant?->hasModule('payments') && $user?->role->canViewBilling()) {
            $today = now()->toDateString();
            $unresolved = [InvoiceStatus::Paid->value, InvoiceStatus::Cancelled->value];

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
                'collected_cents' => (int) Payment::query()
                    ->where('paid_at', '>=', now()->startOfMonth())
                    ->sum('amount_cents'),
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
                    ->count(),
                'today_denied' => AccessLog::query()
                    ->whereBetween('checked_in_at', [$todayStart, $todayEnd])
                    ->where('granted', false)
                    ->count(),
                'unique_members' => AccessLog::query()
                    ->whereBetween('checked_in_at', [$todayStart, $todayEnd])
                    ->distinct()
                    ->count('member_id'),
                'last_entry' => AccessLog::query()
                    ->whereBetween('checked_in_at', [$todayStart, $todayEnd])
                    ->where('direction', 'in')
                    ->where('granted', true)
                    ->latest('checked_in_at')
                    ->first()?->checked_in_at?->toIso8601String(),
            ];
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
            'classStats' => $classStats,
            'accessStats' => $accessStats,
            'operationsStats' => $operationsStats,
            'announcementStats' => $announcementStats,
            'modules' => config('tenancy.modules'),
        ]);
    }
}
