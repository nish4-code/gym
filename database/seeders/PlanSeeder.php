<?php

namespace Database\Seeders;

use App\Models\Plan;
use Illuminate\Database\Seeder;

class PlanSeeder extends Seeder
{
    public function run(): void
    {
        Plan::updateOrCreate(['slug' => 'basic'], [
            'name' => 'Básico',
            'price_cents' => 4900,
            'max_users' => 2,
            'max_members' => 150,
            'modules' => ['members', 'payments', 'reports'],
        ]);

        Plan::updateOrCreate(['slug' => 'pro'], [
            'name' => 'Pro',
            'price_cents' => 9900,
            'max_users' => 10,
            'max_members' => 500,
            'modules' => ['members', 'payments', 'classes', 'access', 'reports', 'communication'],
        ]);

        Plan::updateOrCreate(['slug' => 'enterprise'], [
            'name' => 'Enterprise',
            'price_cents' => 19900,
            'max_users' => 50,
            'max_members' => 5000,
            'modules' => ['members', 'payments', 'classes', 'access', 'reports', 'maintenance', 'communication'],
        ]);
    }
}
