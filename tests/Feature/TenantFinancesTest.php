<?php

namespace Tests\Feature;

use App\Models\CashSession;
use App\Models\Expense;
use App\Models\Plan;
use App\Models\PosSale;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TenantFinancesTest extends TestCase
{
    use RefreshDatabase;

    private ?Plan $defaultPlan = null;

    public function test_finances_tracks_income_expenses_staff_costs_and_annual_series(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $trainer = $this->user($tenant, 'trainer', ['name' => 'Carlos Entrenador']);

        $session = CashSession::create([
            'tenant_id' => $tenant->id,
            'status' => 'open',
            'opened_at' => now(),
            'opening_cents' => 10000,
            'opened_by' => $admin->id,
        ]);

        PosSale::create([
            'tenant_id' => $tenant->id,
            'user_id' => $admin->id,
            'number' => 'VTA-2026-00001',
            'total_cents' => 15000,
            'payment_method' => 'yape',
            'sold_at' => now(),
        ]);

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/finances/expenses', [
                'category' => 'staff',
                'concept' => 'Pago quincena entrenador',
                'amount_cents' => 8000,
                'payment_method' => 'cash',
                'expense_date' => now()->toDateString(),
                'staff_user_id' => $trainer->id,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/finances/expenses', [
                'category' => 'utilities',
                'concept' => 'Recibo de luz',
                'amount_cents' => 3000,
                'payment_method' => 'transfer',
                'expense_date' => now()->toDateString(),
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('cash_movements', [
            'tenant_id' => $tenant->id,
            'cash_session_id' => $session->id,
            'type' => 'expense',
            'amount_cents' => 8000,
        ]);

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/finances?view=year&year='.now()->year)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('filters.view', 'year')
                ->where('summary.income_cents', 15000)
                ->where('summary.expenses_cents', 11000)
                ->where('summary.staff_expenses_cents', 8000)
                ->where('summary.net_cents', 4000)
                ->has('annual_series', 12)
                ->has('staff_breakdown', 1)
                ->where('staff_breakdown.0.staff_name', 'Carlos Entrenador'));

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/reports?mode=year&year='.now()->year)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('mode', 'year')
                ->where('billingStats.collected_cents', 15000)
                ->where('billingStats.expenses_cents', 11000)
                ->where('billingStats.staff_expenses_cents', 8000)
                ->where('billingStats.net_cents', 4000)
                ->has('series', 12));
    }

    public function test_expenses_are_isolated_by_tenant(): void
    {
        $tenantA = $this->tenant(['slug' => 'alpha', 'domain' => 'alpha.localhost']);
        $tenantB = $this->tenant(['slug' => 'beta', 'domain' => 'beta.localhost']);

        $adminA = $this->user($tenantA, 'admin', ['email' => 'admin@alpha.test']);

        Expense::create([
            'tenant_id' => $tenantB->id,
            'category' => 'rent',
            'concept' => 'Alquiler Beta',
            'amount_cents' => 50000,
            'payment_method' => 'transfer',
            'expense_date' => now()->toDateString(),
        ]);

        $this->actingAs($adminA)
            ->get('http://alpha.localhost/app/finances')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.expenses_cents', 0)
                ->has('expenses.data', 0));
    }

    private function plan(array $attributes = []): Plan
    {
        return Plan::create(array_merge([
            'name' => 'Pro',
            'slug' => 'pro',
            'price_cents' => 9900,
            'max_users' => 10,
            'max_members' => 100,
            'modules' => ['members', 'payments', 'reports'],
        ], $attributes));
    }

    private function tenant(array $attributes = []): Tenant
    {
        $attributes['plan_id'] ??= $this->defaultPlan()->id;

        return Tenant::create(array_merge([
            'name' => 'Gimnasio Demo',
            'slug' => 'demo',
            'domain' => 'demo.localhost',
            'status' => 'active',
            'modules' => ['members', 'payments', 'reports'],
        ], $attributes));
    }

    private function defaultPlan(): Plan
    {
        return $this->defaultPlan ??= $this->plan();
    }

    private function user(Tenant $tenant, string $role, array $attributes = []): User
    {
        return User::create(array_merge([
            'tenant_id' => $tenant->id,
            'name' => ucfirst($role).' Demo',
            'email' => $role.'@demo.test',
            'password' => 'password',
            'role' => $role,
        ], $attributes));
    }
}
