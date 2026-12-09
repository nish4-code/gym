<?php

namespace Tests\Feature;

use App\Models\CashSession;
use App\Models\InventoryItem;
use App\Models\Plan;
use App\Models\PosSale;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TenantPosTest extends TestCase
{
    use RefreshDatabase;

    private ?Plan $defaultPlan = null;

    public function test_pos_sale_deducts_stock_records_mixed_payment_and_adds_cash_movement(): void
    {
        $tenant = $this->tenant();
        $reception = $this->user($tenant, 'reception');

        $session = CashSession::create([
            'tenant_id' => $tenant->id,
            'status' => 'open',
            'opened_at' => now(),
            'opening_cents' => 5000,
            'opened_by' => $reception->id,
        ]);

        $water = InventoryItem::create([
            'tenant_id' => $tenant->id,
            'name' => 'Agua mineral 625ml',
            'category' => 'Bebidas',
            'unit' => 'unidad',
            'stock' => 20,
            'min_stock' => 5,
            'unit_cost_cents' => 150,
            'sale_price_cents' => 350,
            'is_active' => true,
            'is_sellable' => true,
        ]);

        $shake = InventoryItem::create([
            'tenant_id' => $tenant->id,
            'name' => 'Batido proteina',
            'category' => 'Suplementos',
            'unit' => 'unidad',
            'stock' => 10,
            'min_stock' => 2,
            'unit_cost_cents' => 600,
            'sale_price_cents' => 1300,
            'is_active' => true,
            'is_sellable' => true,
        ]);

        $this->actingAs($reception)
            ->post('http://demo.localhost/app/pos/sales', [
                'items' => [
                    ['inventory_item_id' => $water->id, 'quantity' => 2],
                    ['inventory_item_id' => $shake->id, 'quantity' => 1],
                ],
                'payments' => [
                    ['method' => 'cash', 'amount_cents' => 1000],
                    ['method' => 'yape', 'amount_cents' => 1000],
                ],
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame(18, $water->fresh()->stock);
        $this->assertSame(9, $shake->fresh()->stock);

        $sale = PosSale::withoutGlobalScopes()->where('tenant_id', $tenant->id)->first();
        $this->assertNotNull($sale);
        $this->assertSame(2000, $sale->total_cents);
        $this->assertSame('mixed', $sale->payment_method);

        $this->assertDatabaseHas('cash_movements', [
            'tenant_id' => $tenant->id,
            'cash_session_id' => $session->id,
            'type' => 'income',
            'method' => 'cash',
            'amount_cents' => 1000,
        ]);

        $this->actingAs($reception)
            ->get('http://demo.localhost/app/pos')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('income_summary.today_pos_cents', 2000)
                ->where('income_summary.month_pos_cents', 2000)
                ->has('sales.data', 1));
    }

    public function test_pos_is_isolated_by_tenant(): void
    {
        $tenantA = $this->tenant(['slug' => 'alpha', 'domain' => 'alpha.localhost']);
        $tenantB = $this->tenant(['slug' => 'beta', 'domain' => 'beta.localhost']);

        $adminA = $this->user($tenantA, 'admin', ['email' => 'admin@alpha.test']);

        InventoryItem::create([
            'tenant_id' => $tenantB->id,
            'name' => 'Producto Privado Beta',
            'category' => 'Bebidas',
            'unit' => 'unidad',
            'stock' => 10,
            'min_stock' => 2,
            'unit_cost_cents' => 100,
            'sale_price_cents' => 500,
            'is_active' => true,
            'is_sellable' => true,
        ]);

        $this->actingAs($adminA)
            ->get('http://alpha.localhost/app/pos')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('products', 0));
    }

    private function plan(array $attributes = []): Plan
    {
        return Plan::create(array_merge([
            'name' => 'Pro',
            'slug' => 'pro',
            'price_cents' => 9900,
            'max_users' => 10,
            'max_members' => 100,
            'modules' => ['members', 'payments'],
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
            'modules' => ['members', 'payments'],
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
