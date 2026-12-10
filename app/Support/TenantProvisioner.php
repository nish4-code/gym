<?php

namespace App\Support;

use App\Models\Plan;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class TenantProvisioner
{
    public function provision(array $data): Tenant
    {
        return DB::transaction(function () use ($data) {
            $plan = Plan::findOrFail($data['plan_id']);

            $tenant = Tenant::create([
                'plan_id' => $plan->id,
                'name' => $data['name'],
                'slug' => $data['slug'],
                'domain' => $data['domain'] ?? null,
                'status' => $data['status'] ?? 'pending',
                'modules' => $data['modules'] ?? $plan->modules,
            ]);

            $admin = User::create([
                'tenant_id' => $tenant->id,
                'name' => $data['admin_name'],
                'email' => $data['admin_email'],
                'password' => $data['admin_password'],
                'role' => 'admin',
            ]);

            AuditLogger::log('tenant.created', $tenant, [
                'admin_email' => $admin->email,
                'plan' => $plan->slug,
            ], $tenant);

            return $tenant;
        });
    }
}
