<?php

namespace Tests\Feature;

use App\Enums\InvoiceStatus;
use App\Enums\PaymentMethod;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\SuperAdmin;
use App\Models\Tenant;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CentralPanelTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        TenantContext::clear();
        parent::tearDown();
    }

    public function test_superadmin_can_login(): void
    {
        $admin = SuperAdmin::create([
            'name' => 'Super Admin',
            'email' => 'admin@pulso.test',
            'password' => 'password',
        ]);

        $response = $this->post('/central/login', [
            'email' => 'admin@pulso.test',
            'password' => 'password',
        ]);

        $response->assertRedirect('/central');
        $this->assertAuthenticatedAs($admin, 'superadmin');
    }

    public function test_superadmin_can_create_a_tenant(): void
    {
        $plan = $this->plan();
        $admin = $this->superAdmin();

        $response = $this->actingAs($admin, 'superadmin')->post('/central/tenants', [
            'name' => 'Gimnasio Norte',
            'slug' => 'gimnasio-norte',
            'domain' => 'norte.localhost',
            'plan_id' => $plan->id,
            'admin_name' => 'Carla Mendez',
            'admin_email' => 'carla@norte.test',
            'admin_password' => 'password123',
            'admin_password_confirmation' => 'password123',
            'modules' => ['members', 'payments'],
        ]);

        $response->assertRedirect();

        $tenant = Tenant::where('slug', 'gimnasio-norte')->firstOrFail();

        $this->assertSame('pending', $tenant->status);
        $this->assertSame(['members', 'payments'], $tenant->modules);
        $this->assertDatabaseHas('users', [
            'tenant_id' => $tenant->id,
            'email' => 'carla@norte.test',
            'role' => 'admin',
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'tenant_id' => $tenant->id,
            'action' => 'tenant.created',
        ]);
    }

    public function test_tenant_cannot_access_the_central_panel(): void
    {
        $tenant = $this->tenant();
        $user = $this->user($tenant);

        $this->actingAs($user)->get('/central')->assertRedirect('/central/login');
        $this->get('http://demo.localhost/central')->assertNotFound();
    }

    public function test_central_panel_requires_a_superadmin(): void
    {
        $this->get('/central')->assertRedirect('/central/login');
    }

    public function test_suspended_tenant_blocks_access(): void
    {
        $tenant = $this->tenant();
        $user = $this->user($tenant);
        $tenant->update(['status' => 'suspended']);

        $this->actingAs($user)
            ->get('http://demo.localhost/app')
            ->assertStatus(403)
            ->assertInertia(fn (Assert $page) => $page->component('tenant/suspended'));
    }

    public function test_tenant_dashboard_loads_for_its_own_user(): void
    {
        $tenant = $this->tenant();
        $user = $this->user($tenant);

        $this->actingAs($user)
            ->get('http://demo.localhost/app')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/dashboard')
                ->where('tenant.id', $tenant->id)
                ->where('user.email', $user->email));
    }

    public function test_user_cannot_login_to_another_tenant(): void
    {
        $tenantA = $this->tenant(['slug' => 'tenant-a', 'domain' => 'tenant-a.localhost']);
        $tenantB = $this->tenant(['slug' => 'tenant-b', 'domain' => 'tenant-b.localhost']);
        $user = $this->user($tenantA);

        $this->post('http://tenant-b.localhost/login', [
            'email' => $user->email,
            'password' => 'password',
        ])->assertSessionHasErrors('email');

        $this->assertGuest();
    }

    public function test_user_scope_isolates_tenants(): void
    {
        $tenantA = $this->tenant(['slug' => 'tenant-a', 'domain' => 'tenant-a.localhost']);
        $tenantB = $this->tenant(['slug' => 'tenant-b', 'domain' => 'tenant-b.localhost']);
        $this->user($tenantA, ['email' => 'a@demo.test']);
        $this->user($tenantB, ['email' => 'b@demo.test']);

        TenantContext::set($tenantA);

        $this->assertSame(1, User::count());
        $this->assertSame(2, User::withoutGlobalScope('tenant')->count());
    }

    public function test_central_dashboard_shares_global_metrics(): void
    {
        $plan = $this->plan();
        $tenantA = $this->tenant([
            'slug' => 'demo',
            'domain' => 'demo.localhost',
            'plan_id' => $plan->id,
            'modules' => ['members', 'payments'],
        ]);
        $tenantB = Tenant::create([
            'name' => 'Gimnasio Norte',
            'slug' => 'norte',
            'domain' => 'norte.localhost',
            'status' => 'pending',
            'modules' => ['members'],
        ]);
        $admin = $this->superAdmin();
        $member = Member::create([
            'tenant_id' => $tenantA->id,
            'first_name' => 'Laura',
            'last_name' => 'Sanchez',
            'document_type' => 'dni',
            'document_number' => '12345678A',
            'email' => 'laura@demo.test',
            'phone' => '600111222',
            'status' => 'active',
            'joined_at' => now()->toDateString(),
        ]);
        $invoice = Invoice::create([
            'tenant_id' => $tenantA->id,
            'member_id' => $member->id,
            'number' => 'F-001',
            'concept' => 'Cuota mensual',
            'amount_cents' => 4500,
            'issue_date' => now()->toDateString(),
            'due_date' => now()->toDateString(),
            'status' => InvoiceStatus::Paid->value,
        ]);
        Payment::create([
            'tenant_id' => $tenantA->id,
            'invoice_id' => $invoice->id,
            'member_id' => $member->id,
            'amount_cents' => 4500,
            'method' => PaymentMethod::Cash->value,
            'paid_at' => now(),
        ]);

        $this->actingAs($admin, 'superadmin')
            ->get('/central')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('central/dashboard')
                ->where('stats.tenants', 2)
                ->where('stats.active', 1)
                ->where('stats.pending', 1)
                ->where('stats.members', 1)
                ->where('stats.collected_cents', 4500)
                ->where('stats.mrr_cents', 9900)
                ->where('stats.new_tenants', 2)
                ->where('moduleAdoption.0.key', 'members')
                ->where('moduleAdoption.0.tenants', 2)
                ->where('moduleAdoption.1.key', 'payments')
                ->where('moduleAdoption.1.tenants', 1));

        $this->assertSame('pending', $tenantB->fresh()->status);
    }

    public function test_central_subdomain_and_sibling_tenant_subdomain_resolve_independently(): void
    {
        config([
            'tenancy.central_domain' => 'gym.example.com',
            'tenancy.tenant_base_domain' => 'example.com',
        ]);

        $admin = $this->superAdmin();
        $this->tenant([
            'name' => 'Demo Gym',
            'slug' => 'demo-gym',
            'domain' => null,
        ]);

        $this->get('http://gym.example.com/')->assertRedirect('/central/login');
        $this->get('http://demo-gym.example.com/')->assertRedirect('/login');
        $this->get('http://demo-gym.example.com/central')->assertNotFound();

        $this->actingAs($admin, 'superadmin')
            ->get('http://gym.example.com/central')
            ->assertOk();
    }

    public function test_database_seeder_populates_all_demo_gym_tables(): void
    {
        $this->seed(\Database\Seeders\DatabaseSeeder::class);
        $this->seed(\Database\Seeders\DatabaseSeeder::class);

        $tables = [
            'plans',
            'super_admins',
            'tenants',
            'users',
            'membership_plans',
            'members',
            'memberships',
            'invoices',
            'payments',
            'cash_sessions',
            'cash_movements',
            'gym_classes',
            'class_sessions',
            'class_bookings',
            'access_logs',
            'incidents',
            'inventory_items',
            'inventory_movements',
            'pos_sales',
            'pos_sale_items',
            'checklist_templates',
            'checklist_template_items',
            'checklist_runs',
            'checklist_run_items',
            'announcements',
            'announcement_reads',
            'audit_logs',
        ];

        foreach ($tables as $table) {
            $this->assertGreaterThan(0, \Illuminate\Support\Facades\DB::table($table)->count(), "Expected rows in {$table}");
        }

        $this->assertSame(1, \Illuminate\Support\Facades\DB::table('super_admins')->count());
        $this->assertSame(1, \Illuminate\Support\Facades\DB::table('users')->count());
        $this->assertSame(1, \Illuminate\Support\Facades\DB::table('tenants')->count());
    }

    public function test_superadmin_can_activate_edit_tenant_manage_users_and_edit_plans(): void
    {
        $planA = $this->plan();
        $planB = Plan::create([
            'name' => 'Enterprise',
            'slug' => 'enterprise',
            'price_cents' => 19900,
            'max_users' => 50,
            'max_members' => 5000,
            'modules' => ['members', 'payments', 'classes', 'access', 'reports'],
        ]);
        $admin = $this->superAdmin();
        $tenant = $this->tenant(['status' => 'pending', 'plan_id' => $planA->id]);
        $otherTenant = $this->tenant(['name' => 'Otro', 'slug' => 'otro', 'domain' => 'otro.localhost', 'plan_id' => $planA->id]);
        $otherUser = $this->user($otherTenant, ['email' => 'otro@demo.test']);

        $this->actingAs($admin, 'superadmin')
            ->patch("/central/tenants/{$tenant->id}/status", ['status' => 'active'])
            ->assertRedirect();

        $this->assertSame('active', $tenant->fresh()->status);

        $this->actingAs($admin, 'superadmin')
            ->patch("/central/tenants/{$tenant->id}", [
                'name' => 'Gimnasio Renovado',
                'slug' => 'gimnasio-renovado',
                'domain' => null,
                'plan_id' => $planB->id,
                'status' => 'active',
            ])
            ->assertRedirect();

        $tenant->refresh();
        $this->assertSame('Gimnasio Renovado', $tenant->name);
        $this->assertSame('gimnasio-renovado', $tenant->slug);
        $this->assertSame($planB->id, $tenant->plan_id);

        $this->actingAs($admin, 'superadmin')
            ->post("/central/tenants/{$tenant->id}/users", [
                'name' => 'Nuevo Admin',
                'email' => 'nuevo@gym.test',
                'role' => 'admin',
                'password' => 'secret1234',
            ])
            ->assertRedirect();

        $createdUser = User::where('email', 'nuevo@gym.test')->firstOrFail();

        $this->actingAs($admin, 'superadmin')
            ->patch("/central/tenants/{$tenant->id}/users/{$createdUser->id}", [
                'name' => 'Admin Editado',
                'email' => 'editado@gym.test',
                'role' => 'manager',
                'password' => 'newpass1234',
            ])
            ->assertRedirect();

        $this->assertSame('Admin Editado', $createdUser->fresh()->name);
        $this->assertSame('editado@gym.test', $createdUser->fresh()->email);

        $this->actingAs($admin, 'superadmin')
            ->patch("/central/tenants/{$tenant->id}/users/{$otherUser->id}", [
                'name' => 'Intento Cruzado',
                'email' => 'otro@demo.test',
                'role' => 'admin',
            ])
            ->assertNotFound();

        $this->actingAs($admin, 'superadmin')
            ->patch("/central/plans/{$planA->id}", [
                'name' => 'Pro Plus',
                'slug' => 'pro-plus',
                'price_cents' => 12900,
                'max_users' => 15,
                'max_members' => 750,
                'modules' => ['members', 'payments', 'access'],
            ])
            ->assertRedirect();

        $this->assertSame('Pro Plus', $planA->fresh()->name);
        $this->assertSame(12900, $planA->fresh()->price_cents);
    }

    private function plan(): Plan
    {
        return Plan::create([
            'name' => 'Pro',
            'slug' => 'pro',
            'price_cents' => 9900,
            'max_users' => 10,
            'max_members' => 500,
            'modules' => ['members', 'payments', 'classes'],
        ]);
    }

    private function superAdmin(): SuperAdmin
    {
        return SuperAdmin::create([
            'name' => 'Super Admin',
            'email' => 'admin@pulso.test',
            'password' => 'password',
        ]);
    }

    private function tenant(array $attributes = []): Tenant
    {
        return Tenant::create(array_merge([
            'name' => 'Gimnasio Demo',
            'slug' => 'demo',
            'domain' => 'demo.localhost',
            'status' => 'active',
            'modules' => ['members', 'payments'],
        ], $attributes));
    }

    private function user(Tenant $tenant, array $attributes = []): User
    {
        return User::create(array_merge([
            'tenant_id' => $tenant->id,
            'name' => 'Admin Demo',
            'email' => 'admin@demo.test',
            'password' => 'password',
            'role' => 'admin',
        ], $attributes));
    }
}
