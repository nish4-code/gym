<?php

namespace App\Http\Controllers\Central;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Member;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Tenant;
use App\Models\User;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(): Response
    {
        $tenants = Tenant::all(['id', 'status', 'modules']);
        $activeTenants = Tenant::where('status', 'active')->with('plan')->get();

        $moduleAdoption = collect(config('tenancy.modules'))
            ->map(fn (string $label, string $key) => [
                'key' => $key,
                'label' => $label,
                'tenants' => $tenants->filter(fn (Tenant $tenant) => in_array($key, $tenant->modules ?? [], true))->count(),
            ])
            ->values();

        return Inertia::render('central/dashboard', [
            'stats' => [
                'tenants' => $tenants->count(),
                'active' => $tenants->where('status', 'active')->count(),
                'pending' => $tenants->where('status', 'pending')->count(),
                'suspended' => $tenants->where('status', 'suspended')->count(),
                'users' => User::withoutGlobalScope('tenant')->count(),
                'plans' => Plan::count(),
                'members' => Member::withoutGlobalScope('tenant')->count(),
                'collected_cents' => (int) Payment::withoutGlobalScope('tenant')
                    ->where('paid_at', '>=', now()->startOfMonth())
                    ->sum('amount_cents'),
                'mrr_cents' => (int) $activeTenants->sum(fn (Tenant $tenant) => $tenant->plan?->price_cents ?? 0),
                'new_tenants' => Tenant::where('created_at', '>=', now()->startOfMonth())->count(),
            ],
            'moduleAdoption' => $moduleAdoption,
            'tenants' => Tenant::with('plan')->latest()->take(5)->get(),
            'plans' => Plan::orderBy('price_cents')->get(),
            'activity' => AuditLog::with('tenant')->latest('created_at')->take(6)->get(),
        ]);
    }
}
