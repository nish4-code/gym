<?php

namespace Tests\Feature;

use App\Models\CashSession;
use App\Models\InventoryItem;
use App\Models\Member;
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
                ->component('tenant/pos/index')
                ->has('products', 2));

        $this->actingAs($reception)
            ->get('http://demo.localhost/app/pos/sales?method=mixed')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/pos/sales')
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

    public function test_stock_entry_adds_units_and_records_purchase_movements(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin', ['email' => 'admin@demo.test']);

        $water = InventoryItem::create([
            'tenant_id' => $tenant->id,
            'name' => 'Agua mineral 625ml',
            'category' => 'Bebidas',
            'unit' => 'unidad',
            'stock' => 4,
            'min_stock' => 5,
            'unit_cost_cents' => 150,
            'sale_price_cents' => 350,
            'is_active' => true,
            'is_sellable' => true,
        ]);

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/pos/stock', [
                'supplier' => 'Distribuidora Sur',
                'reference' => 'F001-0023',
                'entries' => [
                    ['inventory_item_id' => $water->id, 'quantity' => 24, 'unit_cost_cents' => 160],
                ],
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame(28, $water->fresh()->stock);
        $this->assertSame(160, $water->fresh()->unit_cost_cents);

        $this->assertDatabaseHas('inventory_movements', [
            'tenant_id' => $tenant->id,
            'inventory_item_id' => $water->id,
            'type' => 'purchase',
            'quantity' => 24,
            'total_cents' => 3840,
            'supplier' => 'Distribuidora Sur',
            'reference' => 'F001-0023',
        ]);
    }

    public function test_stock_entry_requires_billing_role_and_own_tenant_products(): void
    {
        $tenantA = $this->tenant(['slug' => 'alpha', 'domain' => 'alpha.localhost']);
        $tenantB = $this->tenant(['slug' => 'beta', 'domain' => 'beta.localhost']);
        $trainer = $this->user($tenantA, 'trainer', ['email' => 'trainer@alpha.test']);
        $admin = $this->user($tenantA, 'admin', ['email' => 'admin@alpha.test']);

        $foreign = InventoryItem::create([
            'tenant_id' => $tenantB->id,
            'name' => 'Producto Beta',
            'category' => 'Bebidas',
            'unit' => 'unidad',
            'stock' => 3,
            'min_stock' => 1,
            'unit_cost_cents' => 100,
            'sale_price_cents' => 300,
            'is_active' => true,
            'is_sellable' => true,
        ]);

        $payload = ['entries' => [['inventory_item_id' => $foreign->id, 'quantity' => 5]]];

        $this->actingAs($trainer)
            ->post('http://alpha.localhost/app/pos/stock', $payload)
            ->assertForbidden();

        $this->actingAs($admin)
            ->post('http://alpha.localhost/app/pos/stock', $payload)
            ->assertSessionHasErrors('entries.0.inventory_item_id');

        $this->assertSame(3, $foreign->fresh()->stock);
    }

    public function test_pos_member_lookup_searches_active_members_by_document(): void
    {
        $tenant = $this->tenant();
        $reception = $this->user($tenant, 'reception');

        Member::create([
            'tenant_id' => $tenant->id,
            'first_name' => 'Laura',
            'last_name' => 'Sanchez',
            'document_type' => 'dni',
            'document_number' => '70123456',
            'status' => 'active',
            'joined_at' => now()->toDateString(),
        ]);

        Member::create([
            'tenant_id' => $tenant->id,
            'first_name' => 'Pablo',
            'last_name' => 'Gil',
            'document_type' => 'dni',
            'document_number' => '70123999',
            'status' => 'inactive',
            'joined_at' => now()->toDateString(),
        ]);

        $this->actingAs($reception)
            ->getJson('http://demo.localhost/app/pos/members?q=7012')
            ->assertOk()
            ->assertJsonCount(1, 'results')
            ->assertJsonPath('results.0.document_number', '70123456');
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
