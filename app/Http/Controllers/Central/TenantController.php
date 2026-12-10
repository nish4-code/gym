<?php

namespace App\Http\Controllers\Central;

use App\Enums\TenantRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Central\StoreTenantRequest;
use App\Http\Requests\Central\StoreTenantUserRequest;
use App\Http\Requests\Central\UpdateTenantModulesRequest;
use App\Http\Requests\Central\UpdateTenantRequest;
use App\Http\Requests\Central\UpdateTenantStatusRequest;
use App\Http\Requests\Central\UpdateTenantUserRequest;
use App\Models\Plan;
use App\Models\Tenant;
use App\Models\User;
use App\Support\AuditLogger;
use App\Support\TenantProvisioner;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TenantController extends Controller
{
    public function index(Request $request): Response
    {
        $search = $request->string('search')->toString();
        $status = $request->string('status')->toString();

        $tenants = Tenant::query()
            ->with('plan')
            ->withCount('users')
            ->when($search, function ($query) use ($search) {
                $query->where(function ($query) use ($search) {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhere('slug', 'like', "%{$search}%")
                        ->orWhere('domain', 'like', "%{$search}%");
                });
            })
            ->when($status, fn ($query) => $query->where('status', $status))
            ->latest()
            ->get();

        return Inertia::render('central/tenants/index', [
            'tenants' => $tenants,
            'filters' => [
                'search' => $search,
                'status' => $status,
            ],
            'statuses' => ['pending', 'active', 'suspended', 'cancelled'],
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('central/tenants/create', [
            'plans' => Plan::orderBy('price_cents')->get(),
            'modules' => config('tenancy.modules'),
        ]);
    }

    public function store(StoreTenantRequest $request, TenantProvisioner $provisioner): RedirectResponse
    {
        $tenant = $provisioner->provision($request->validated());

        return redirect("/central/tenants/{$tenant->id}")
            ->with('success', $tenant->isActive()
                ? 'Cliente creado y activado.'
                : 'Cliente creado. Activa el sistema para permitir el acceso.');
    }

    public function show(Tenant $tenant): Response
    {
        $tenant->load([
            'plan',
            'users' => fn ($query) => $query->orderBy('name'),
            'auditLogs' => fn ($query) => $query->latest('created_at')->limit(20),
        ]);

        return Inertia::render('central/tenants/show', [
            'tenant' => $tenant,
            'plans' => Plan::orderBy('price_cents')->get(),
            'modules' => config('tenancy.modules'),
            'statuses' => ['pending', 'active', 'suspended', 'cancelled'],
            'roles' => array_map(
                fn (TenantRole $role) => ['value' => $role->value, 'label' => $role->label()],
                TenantRole::cases(),
            ),
        ]);
    }

    public function update(UpdateTenantRequest $request, Tenant $tenant): RedirectResponse
    {
        $data = $request->validated();
        $previous = $tenant->only(['name', 'slug', 'domain', 'plan_id', 'status']);

        $tenant->update([
            'name' => $data['name'],
            'slug' => $data['slug'],
            'domain' => $data['domain'] ?? null,
            'plan_id' => $data['plan_id'],
            'status' => $data['status'],
            'suspended_at' => $data['status'] === 'suspended' ? ($tenant->suspended_at ?? now()) : null,
            'cancelled_at' => $data['status'] === 'cancelled' ? ($tenant->cancelled_at ?? now()) : null,
        ]);

        AuditLogger::log('tenant.updated', $tenant, [
            'before' => $previous,
            'after' => $tenant->only(['name', 'slug', 'domain', 'plan_id', 'status']),
        ], $tenant);

        return back()->with('success', 'Datos del cliente actualizados.');
    }

    public function updateStatus(UpdateTenantStatusRequest $request, Tenant $tenant): RedirectResponse
    {
        $previous = $tenant->status;
        $status = $request->validated('status');

        $tenant->update([
            'status' => $status,
            'suspended_at' => $status === 'suspended' ? now() : null,
            'cancelled_at' => $status === 'cancelled' ? now() : null,
        ]);

        AuditLogger::log('tenant.status_changed', $tenant, [
            'from' => $previous,
            'to' => $status,
        ], $tenant);

        return back()->with('success', 'Estado del cliente actualizado.');
    }

    public function updateModules(UpdateTenantModulesRequest $request, Tenant $tenant): RedirectResponse
    {
        $modules = array_values($request->validated('modules'));

        $tenant->update([
            'modules' => $modules,
        ]);

        AuditLogger::log('tenant.modules_updated', $tenant, [
            'modules' => $modules,
        ], $tenant);

        return back()->with('success', 'Módulos del cliente actualizados.');
    }

    public function storeUser(StoreTenantUserRequest $request, Tenant $tenant): RedirectResponse
    {
        $data = $request->validated();

        $user = User::create([
            'tenant_id' => $tenant->id,
            'name' => $data['name'],
            'email' => $data['email'],
            'role' => $data['role'],
            'password' => $data['password'],
        ]);

        AuditLogger::log('tenant.user_created', $user, [
            'email' => $user->email,
            'role' => $user->role->value,
        ], $tenant);

        return back()->with('success', "Usuario {$user->name} creado para {$tenant->name}.");
    }

    public function updateUser(UpdateTenantUserRequest $request, Tenant $tenant, User $user): RedirectResponse
    {
        abort_unless($user->tenant_id === $tenant->id, 404);

        $data = $request->validated();
        $payload = [
            'name' => $data['name'],
            'email' => $data['email'],
            'role' => $data['role'],
        ];

        if (! empty($data['password'])) {
            $payload['password'] = $data['password'];
        }

        $user->update($payload);

        AuditLogger::log('tenant.user_updated', $user, [
            'email' => $user->email,
            'role' => $user->role->value,
            'password_changed' => ! empty($data['password']),
        ], $tenant);

        return back()->with('success', "Usuario {$user->name} actualizado.");
    }
}
