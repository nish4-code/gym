<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Plan;
use App\Models\Tenant;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TenantTeamTest extends TestCase
{
    use RefreshDatabase;

    private ?Plan $defaultPlan = null;

    protected function tearDown(): void
    {
        TenantContext::clear();
        parent::tearDown();
    }

    public function test_admin_can_view_the_team(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $this->user($tenant, 'reception', ['email' => 'recepcion@demo.test']);

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/team')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/team/index')
                ->has('members', 2)
                ->where('can_create', true)
                ->where('usage.used', 2)
                ->where('usage.limit', 10));
    }

    public function test_admin_can_create_a_team_member(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');

        $response = $this->actingAs($admin)->post('http://demo.localhost/app/team', [
            'name' => 'Ana Torres',
            'email' => 'ana@demo.test',
            'role' => 'reception',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $response->assertRedirect('/app/team');

        $this->assertDatabaseHas('users', [
            'tenant_id' => $tenant->id,
            'email' => 'ana@demo.test',
            'role' => 'reception',
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'tenant_id' => $tenant->id,
            'action' => 'team.member_created',
        ]);
    }

    public function test_manager_can_invite_reception_but_not_an_admin(): void
    {
        $tenant = $this->tenant();
        $manager = $this->user($tenant, 'manager');

        $this->actingAs($manager)->post('http://demo.localhost/app/team', [
            'name' => 'Ana Torres',
            'email' => 'ana@demo.test',
            'role' => 'reception',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertRedirect('/app/team');

        $this->assertDatabaseHas('users', ['email' => 'ana@demo.test', 'role' => 'reception']);

        $this->actingAs($manager)->post('http://demo.localhost/app/team', [
            'name' => 'Otro Admin',
            'email' => 'otro@demo.test',
            'role' => 'admin',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertSessionHasErrors('role');

        $this->assertDatabaseMissing('users', ['email' => 'otro@demo.test']);
    }

    public function test_reception_cannot_access_team_management(): void
    {
        $tenant = $this->tenant();
        $reception = $this->user($tenant, 'reception');

        $this->actingAs($reception)->get('http://demo.localhost/app/team')->assertForbidden();
        $this->actingAs($reception)->get('http://demo.localhost/app/team/create')->assertForbidden();
        $this->actingAs($reception)->post('http://demo.localhost/app/team', [
            'name' => 'Ana Torres',
            'email' => 'ana@demo.test',
            'role' => 'reception',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertForbidden();
    }

    public function test_member_role_cannot_access_team_management(): void
    {
        $tenant = $this->tenant();
        $member = $this->user($tenant, 'member');

        $this->actingAs($member)->get('http://demo.localhost/app/team')->assertForbidden();
    }

    public function test_admin_cannot_delete_self(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');

        $this->actingAs($admin)
            ->delete("http://demo.localhost/app/team/{$admin->id}")
            ->assertForbidden();

        $this->assertDatabaseHas('users', ['id' => $admin->id]);
    }

    public function test_last_admin_cannot_be_demoted(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');

        $this->actingAs($admin)
            ->patch("http://demo.localhost/app/team/{$admin->id}", [
                'name' => $admin->name,
                'email' => $admin->email,
                'role' => 'manager',
            ])
            ->assertSessionHasErrors('role');

        $this->assertDatabaseHas('users', ['id' => $admin->id, 'role' => 'admin']);
    }

    public function test_manager_can_update_their_own_profile_without_changing_role(): void
    {
        $tenant = $this->tenant();
        $manager = $this->user($tenant, 'manager');

        $this->actingAs($manager)
            ->patch("http://demo.localhost/app/team/{$manager->id}", [
                'name' => 'Gerente Actualizado',
                'email' => $manager->email,
                'role' => 'manager',
            ])
            ->assertRedirect('/app/team');

        $this->assertDatabaseHas('users', [
            'id' => $manager->id,
            'name' => 'Gerente Actualizado',
            'role' => 'manager',
        ]);

        $this->actingAs($manager)
            ->patch("http://demo.localhost/app/team/{$manager->id}", [
                'name' => 'Gerente Actualizado',
                'email' => $manager->email,
                'role' => 'reception',
            ])
            ->assertSessionHasErrors('role');
    }

    public function test_manager_cannot_edit_an_admin(): void
    {
        $tenant = $this->tenant();
        $manager = $this->user($tenant, 'manager');
        $admin = $this->user($tenant, 'admin', ['email' => 'admin@demo.test']);

        $this->actingAs($manager)
            ->patch("http://demo.localhost/app/team/{$admin->id}", [
                'name' => 'Nombre cambiado',
                'email' => $admin->email,
                'role' => 'admin',
            ])
            ->assertForbidden();
    }

    public function test_team_members_are_isolated_by_tenant(): void
    {
        $tenantA = $this->tenant();
        $tenantB = $this->tenant(['slug' => 'otro', 'domain' => 'otro.localhost']);
        $adminA = $this->user($tenantA, 'admin');
        $userB = $this->user($tenantB, 'reception', ['email' => 'recepcion@otro.test']);

        $this->actingAs($adminA)
            ->get("http://demo.localhost/app/team/{$userB->id}/edit")
            ->assertNotFound();

        $this->actingAs($adminA)
            ->patch("http://demo.localhost/app/team/{$userB->id}", [
                'name' => 'Intruso',
                'email' => $userB->email,
                'role' => 'reception',
            ])
            ->assertNotFound();
    }

    public function test_plan_user_limit_is_enforced(): void
    {
        $tenant = $this->tenant(['plan_id' => $this->plan(['max_users' => 2])->id]);
        $admin = $this->user($tenant, 'admin');
        $this->user($tenant, 'reception', ['email' => 'recepcion@demo.test']);

        $this->actingAs($admin)->post('http://demo.localhost/app/team', [
            'name' => 'Ana Torres',
            'email' => 'ana@demo.test',
            'role' => 'trainer',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertSessionHasErrors('plan');

        $this->assertDatabaseMissing('users', ['email' => 'ana@demo.test']);
    }

    public function test_role_changes_are_audited(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $reception = $this->user($tenant, 'reception', ['email' => 'recepcion@demo.test']);

        $this->actingAs($admin)
            ->patch("http://demo.localhost/app/team/{$reception->id}", [
                'name' => $reception->name,
                'email' => $reception->email,
                'role' => 'manager',
            ])
            ->assertRedirect('/app/team');

        $log = AuditLog::where('action', 'team.member_updated')->latest('created_at')->firstOrFail();

        $this->assertSame('reception', $log->metadata['role_from']);
        $this->assertSame('manager', $log->metadata['role_to']);
        $this->assertTrue($log->metadata['role_changed']);
    }

    public function test_admin_can_remove_another_admin_when_more_than_one_exists(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $second = $this->user($tenant, 'admin', ['email' => 'admin2@demo.test']);

        $this->actingAs($admin)
            ->delete("http://demo.localhost/app/team/{$second->id}")
            ->assertRedirect('/app/team');

        $this->assertDatabaseMissing('users', ['id' => $second->id]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'team.member_removed']);
    }

    public function test_tenant_dashboard_shares_role_permissions(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $reception = $this->user($tenant, 'reception', ['email' => 'recepcion@demo.test']);

        $this->actingAs($admin)
            ->get('http://demo.localhost/app')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.role_label', 'Administrador')
                ->where('auth.user.permissions.manage_team', true)
                ->where('auth.user.permissions.assign_roles', true));

        $this->actingAs($reception)
            ->get('http://demo.localhost/app')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.role_label', 'Recepcion')
                ->where('auth.user.permissions.manage_team', false)
                ->where('auth.user.permissions.assign_roles', false));
    }

    private function plan(array $attributes = []): Plan
    {
        return Plan::create(array_merge([
            'name' => 'Pro',
            'slug' => 'pro',
            'price_cents' => 9900,
            'max_users' => 10,
            'max_members' => 500,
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
