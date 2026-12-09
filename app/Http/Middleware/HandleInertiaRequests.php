<?php

namespace App\Http\Middleware;

use App\Models\Announcement;
use App\Models\Member;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        $tenant = TenantContext::get();
        $currentUser = $request->user();
        $user = $currentUser instanceof User ? $currentUser : null;
        $member = $request->user('member');
        $member = $member instanceof Member ? $member : null;

        return [
            ...parent::share($request),
            'app' => [
                'name' => config('app.name'),
            ],
            'tenant' => $tenant ? [
                'id' => $tenant->id,
                'name' => $tenant->name,
                'slug' => $tenant->slug,
                'status' => $tenant->status,
                'modules' => $tenant->modules,
                'plan' => $tenant->plan?->only('id', 'name', 'slug'),
            ] : null,
            'auth' => [
                'superadmin' => $request->user('superadmin')?->only('id', 'name', 'email'),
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
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
            'notifications' => fn () => $user ? $this->staffNotifications($user) : null,
            'portal' => $member ? [
                'id' => $member->id,
                'first_name' => $member->first_name,
                'last_name' => $member->last_name,
                'full_name' => $member->fullName(),
                'email' => $member->email,
                'status_label' => $member->status->label(),
            ] : null,
            'portalNotifications' => fn () => $member ? $this->memberNotifications($member) : null,
            'centralDomain' => config('tenancy.central_domain'),
            'tenantBaseDomain' => config('tenancy.tenant_base_domain'),
            'availableModules' => config('tenancy.modules'),
        ];
    }

    private function staffNotifications(User $user): array
    {
        $announcements = Announcement::query()
            ->forStaff()
            ->active()
            ->withExists(['reads as is_read' => fn ($query) => $query->where('user_id', $user->id)])
            ->orderByDesc('pinned')
            ->latest('published_at')
            ->get();

        return [
            'unread' => $announcements->filter(fn (Announcement $announcement) => ! $announcement->is_read)->count(),
            'items' => $announcements
                ->take(6)
                ->map(fn (Announcement $announcement) => [
                    'id' => $announcement->id,
                    'title' => $announcement->title,
                    'body' => $announcement->body,
                    'audience_label' => $announcement->audience->label(),
                    'pinned' => $announcement->pinned,
                    'is_read' => (bool) $announcement->is_read,
                    'published_at' => $announcement->published_at?->toIso8601String(),
                ])
                ->values()
                ->all(),
        ];
    }

    private function memberNotifications(Member $member): array
    {
        $announcements = Announcement::query()
            ->forMembers()
            ->active()
            ->withExists(['reads as is_read' => fn ($query) => $query->where('member_id', $member->id)])
            ->orderByDesc('pinned')
            ->latest('published_at')
            ->get();

        return [
            'unread' => $announcements->filter(fn (Announcement $announcement) => ! $announcement->is_read)->count(),
            'items' => $announcements
                ->take(6)
                ->map(fn (Announcement $announcement) => [
                    'id' => $announcement->id,
                    'title' => $announcement->title,
                    'body' => $announcement->body,
                    'pinned' => $announcement->pinned,
                    'is_read' => (bool) $announcement->is_read,
                    'published_at' => $announcement->published_at?->toIso8601String(),
                ])
                ->values()
                ->all(),
        ];
    }
}
