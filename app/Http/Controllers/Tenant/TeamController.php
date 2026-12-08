<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\TenantRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\StoreTeamMemberRequest;
use App\Http\Requests\Tenant\UpdateTeamMemberRequest;
use App\Models\User;
use App\Support\AuditLogger;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TeamController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', User::class);

        $actor = $request->user();
        $tenant = TenantContext::get();
        $staff = array_map(fn (TenantRole $role) => $role->value, TenantRole::staff());
        $priority = array_flip($staff);

        $members = User::query()
            ->whereIn('role', $staff)
            ->orderBy('name')
            ->get()
            ->sortBy(fn (User $user) => $priority[$user->role->value] ?? 99)
            ->values();

        $usage = $this->usage();

        return Inertia::render('tenant/team/index', [
            'members' => $members->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role->value,
                'role_label' => $user->role->label(),
                'is_self' => $user->is($actor),
                'can_update' => $actor->can('update', $user),
                'can_delete' => $actor->can('delete', $user),
                'created_at' => $user->created_at,
            ]),
            'roles' => $this->roleOptions($actor),
            'usage' => $usage,
            'can_create' => $actor->can('create', User::class) && $this->hasCapacity($usage),
        ]);
    }

    public function create(Request $request): Response
    {
        $this->authorize('create', User::class);

        return Inertia::render('tenant/team/create', [
            'roles' => $this->roleOptions($request->user()),
            'usage' => $this->usage(),
        ]);
    }

    public function store(StoreTeamMemberRequest $request): RedirectResponse
    {
        $data = $request->validated();

        $member = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'role' => $data['role'],
            'password' => $data['password'],
        ]);

        AuditLogger::log('team.member_created', $member, [
            'role' => $member->role->value,
        ], TenantContext::get());

        return redirect('/app/team')->with('success', 'Miembro del equipo creado.');
    }

    public function edit(Request $request, User $user): Response
    {
        $this->authorize('update', $user);

        return Inertia::render('tenant/team/edit', [
            'member' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role->value,
                'role_label' => $user->role->label(),
                'created_at' => $user->created_at,
            ],
            'roles' => $this->roleOptions($request->user(), $user),
            'is_self' => $user->is($request->user()),
            'can_delete' => $request->user()->can('delete', $user),
        ]);
    }

    public function update(UpdateTeamMemberRequest $request, User $user): RedirectResponse
    {
        $data = $request->validated();
        $previousRole = $user->role;

        $user->name = $data['name'];
        $user->email = $data['email'];
        $user->role = $data['role'];

        if (! empty($data['password'])) {
            $user->password = $data['password'];
        }

        $user->save();

        AuditLogger::log('team.member_updated', $user, [
            'role_from' => $previousRole->value,
            'role_to' => $user->role->value,
            'role_changed' => $previousRole !== $user->role,
        ], TenantContext::get());

        return redirect('/app/team')->with('success', 'Miembro del equipo actualizado.');
    }

    public function destroy(Request $request, User $user): RedirectResponse
    {
        $this->authorize('delete', $user);

        AuditLogger::log('team.member_removed', $user, [
            'email' => $user->email,
            'role' => $user->role->value,
        ], TenantContext::get());

        $user->delete();

        return redirect('/app/team')->with('success', 'Miembro del equipo eliminado.');
    }

    private function roleOptions(User $actor, ?User $target = null): array
    {
        $roles = $actor->role->assignableRoles();

        if ($target && ! in_array($target->role, $roles, true)) {
            $roles[] = $target->role;
        }

        return array_map(
            fn (TenantRole $role) => [
                'value' => $role->value,
                'label' => $role->label(),
                'description' => $role->description(),
            ],
            $roles,
        );
    }

    private function usage(): array
    {
        $tenant = TenantContext::get();

        $used = $tenant
            ? User::withoutGlobalScope('tenant')->where('tenant_id', $tenant->id)->count()
            : 0;

        return [
            'used' => $used,
            'limit' => $tenant?->plan?->max_users,
        ];
    }

    private function hasCapacity(array $usage): bool
    {
        return $usage['limit'] === null || $usage['used'] < $usage['limit'];
    }
}
