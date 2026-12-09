<?php

namespace App\Http\Controllers\Central;

use App\Http\Controllers\Controller;
use App\Http\Requests\Central\StoreTenantRequest;
use App\Http\Requests\Central\UpdateTenantModulesRequest;
use App\Http\Requests\Central\UpdateTenantStatusRequest;
use App\Models\Plan;
use App\Models\Tenant;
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
            ->with('success', 'Cliente creado. Activa el sistema para permitir el acceso.');
    }

    public function show(Tenant $tenant): Response
    {
        $tenant->load([
            'plan',
            'users',
            'auditLogs' => fn ($query) => $query->latest('created_at')->limit(20),
        ]);

        return Inertia::render('central/tenants/show', [
            'tenant' => $tenant,
            'modules' => config('tenancy.modules'),
            'statuses' => ['pending', 'active', 'suspended', 'cancelled'],
        ]);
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

        return back()->with('success', 'Modulos del cliente actualizados.');
    }
}
