<?php

namespace Database\Seeders;

use App\Models\Plan;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Database\Seeder;

class DemoGymTenantSeeder extends Seeder
{
    public function run(): void
    {
        $plan = Plan::where('slug', 'enterprise')->firstOrFail();

        $tenant = Tenant::updateOrCreate(['slug' => 'demo-gym'], [
            'plan_id' => $plan->id,
            'name' => 'Demo Gym',
            'domain' => null,
            'status' => 'active',
            'modules' => $plan->modules,
        ]);

        User::updateOrCreate(['email' => 'comarraymeh@gmail.com'], [
            'tenant_id' => $tenant->id,
            'name' => 'Administrador Demo Gym',
            'password' => '3m5c2998',
            'role' => 'admin',
        ]);
    }
}
