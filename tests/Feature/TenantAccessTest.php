<?php

namespace Tests\Feature;

use App\Enums\AccessDirection;
use App\Enums\AccessMethod;
use App\Models\AccessLog;
use App\Models\Member;
use App\Models\Membership;
use App\Models\MembershipPlan;
use App\Models\Plan;
use App\Models\Tenant;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TenantAccessTest extends TestCase
{
    use RefreshDatabase;

    private ?Plan $defaultPlan = null;

    protected function tearDown(): void
    {
        TenantContext::clear();
        parent::tearDown();
    }

    public function test_access_control_is_limited_to_staff_that_handles_the_door(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $reception = $this->user($tenant, 'reception');
        $trainer = $this->user($tenant, 'trainer');
        $memberRole = $this->user($tenant, 'member');
        $member = $this->memberWithMembership($tenant);

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/access')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/access/index')
                ->where('can_manage_access', true)
                ->where('can_view_classes', true));

        $this->actingAs($reception)
            ->get('http://demo.localhost/app/access')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/access/index')
                ->where('can_manage_access', true));

        $this->actingAs($trainer)
            ->get('http://demo.localhost/app/access')
            ->assertForbidden();

        $this->actingAs($memberRole)
            ->get('http://demo.localhost/app/access')
            ->assertForbidden();

        $this->actingAs($trainer)
            ->post('http://demo.localhost/app/access', $this->accessPayload($member))
            ->assertForbidden();
    }

    public function test_an_entry_is_granted_with_an_active_membership(): void
    {
        $tenant = $this->tenant();
        $reception = $this->user($tenant, 'reception');
        $member = $this->memberWithMembership($tenant);

        $this->actingAs($reception)
            ->post('http://demo.localhost/app/access', $this->accessPayload($member))
            ->assertRedirect()
            ->assertSessionHas('success');

        $log = AccessLog::firstOrFail();

        $this->assertSame($tenant->id, $log->tenant_id);
        $this->assertSame($member->id, $log->member_id);
        $this->assertSame(AccessDirection::In, $log->direction);
        $this->assertTrue($log->granted);
        $this->assertNull($log->reason);
        $this->assertSame($reception->id, $log->registered_by);
        $this->assertDatabaseHas('audit_logs', ['action' => 'access.registered', 'tenant_id' => $tenant->id]);

        $this->actingAs($reception)
            ->get('http://demo.localhost/app/access')
            ->assertInertia(fn (Assert $page) => $page
                ->where('stats.granted', 1)
                ->where('stats.denied', 0)
                ->where('stats.total', 1));
    }

    public function test_an_entry_is_denied_without_an_active_membership(): void
    {
        $tenant = $this->tenant();
        $reception = $this->user($tenant, 'reception');
        $activeWithoutMembership = $this->member($tenant, [
            'document_number' => '11111111A',
            'email' => 'sinplan@demo.test',
        ]);
        $inactive = $this->member($tenant, [
            'document_number' => '22222222B',
            'email' => 'inactivo@demo.test',
            'status' => 'inactive',
        ]);

        $this->actingAs($reception)
            ->post('http://demo.localhost/app/access', $this->accessPayload($activeWithoutMembership))
            ->assertSessionHas('error');

        $this->assertDatabaseHas('access_logs', [
            'member_id' => $activeWithoutMembership->id,
            'granted' => false,
            'reason' => 'Sin membresia vigente',
        ]);

        $this->actingAs($reception)
            ->post('http://demo.localhost/app/access', $this->accessPayload($inactive))
            ->assertSessionHas('error');

        $this->assertDatabaseHas('access_logs', [
            'member_id' => $inactive->id,
            'granted' => false,
            'reason' => 'Cliente inactivo',
        ]);

        $this->actingAs($reception)
            ->get('http://demo.localhost/app/access')
            ->assertInertia(fn (Assert $page) => $page
                ->where('stats.granted', 0)
                ->where('stats.denied', 2));
    }

    public function test_an_exit_is_always_granted(): void
    {
        $tenant = $this->tenant();
        $reception = $this->user($tenant, 'reception');
        $member = $this->member($tenant, ['status' => 'inactive']);

        $this->actingAs($reception)
            ->post('http://demo.localhost/app/access', [
                ...$this->accessPayload($member),
                'direction' => AccessDirection::Out->value,
            ])
            ->assertSessionHas('success');

        $log = AccessLog::firstOrFail();

        $this->assertTrue($log->granted);
        $this->assertNull($log->reason);
        $this->assertSame(AccessDirection::Out, $log->direction);
    }

    public function test_access_is_isolated_by_tenant(): void
    {
        $tenantA = $this->tenant();
        $tenantB = $this->tenant(['slug' => 'otro', 'domain' => 'otro.localhost']);
        $receptionA = $this->user($tenantA, 'reception');
        $memberA = $this->memberWithMembership($tenantA);
        $memberB = $this->memberWithMembership($tenantB, [
            'document_number' => '99999999Z',
            'email' => 'otro@demo.test',
        ]);

        $this->actingAs($receptionA)
            ->post('http://demo.localhost/app/access', $this->accessPayload($memberB))
            ->assertSessionHasErrors('member_id');

        $this->assertSame(0, AccessLog::withoutGlobalScopes()->count());

        $this->actingAs($receptionA)
            ->post('http://demo.localhost/app/access', $this->accessPayload($memberA))
            ->assertRedirect();

        $this->actingAs($receptionA)
            ->get('http://demo.localhost/app/access')
            ->assertInertia(fn (Assert $page) => $page
                ->has('logs.data', 1)
                ->where('logs.data.0.member.id', $memberA->id));
    }

    public function test_access_module_must_be_enabled(): void
    {
        $tenant = $this->tenant(['modules' => ['members']]);
        $admin = $this->user($tenant, 'admin');
        $member = $this->memberWithMembership($tenant);

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/access')
            ->assertNotFound();

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/access', $this->accessPayload($member))
            ->assertNotFound();
    }

    public function test_dashboard_shares_access_stats_and_permissions(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $memberRole = $this->user($tenant, 'member');
        $member = $this->memberWithMembership($tenant);

        $this->log($tenant, $member, ['granted' => true]);
        $this->log($tenant, $member, ['granted' => true, 'direction' => AccessDirection::Out->value]);
        $this->log($tenant, $member, ['granted' => false, 'reason' => 'Sin membresia vigente']);

        $this->actingAs($admin)
            ->get('http://demo.localhost/app')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.permissions.view_access', true)
                ->where('auth.user.permissions.manage_access', true)
                ->where('accessStats.today_granted', 2)
                ->where('accessStats.today_denied', 1)
                ->where('accessStats.unique_members', 1)
                ->where('accessStats.last_entry', fn ($value) => $value !== null));

        $this->actingAs($memberRole)
            ->get('http://demo.localhost/app')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.permissions.view_access', false)
                ->where('accessStats', null));
    }

    private function accessPayload(Member $member): array
    {
        return [
            'member_id' => $member->id,
            'direction' => AccessDirection::In->value,
            'method' => AccessMethod::Card->value,
            'notes' => null,
        ];
    }

    private function log(Tenant $tenant, Member $member, array $attributes = []): AccessLog
    {
        return AccessLog::create(array_merge([
            'tenant_id' => $tenant->id,
            'member_id' => $member->id,
            'direction' => AccessDirection::In->value,
            'method' => AccessMethod::Card->value,
            'granted' => true,
            'checked_in_at' => now(),
        ], $attributes));
    }

    private function plan(array $attributes = []): Plan
    {
        return Plan::create(array_merge([
            'name' => 'Pro',
            'slug' => 'pro',
            'price_cents' => 9900,
            'max_users' => 10,
            'max_members' => 100,
            'modules' => ['members', 'payments', 'classes', 'access'],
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
            'modules' => ['members', 'payments', 'classes', 'access'],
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

    private function member(Tenant $tenant, array $attributes = []): Member
    {
        return Member::create(array_merge([
            'tenant_id' => $tenant->id,
            'first_name' => 'Laura',
            'last_name' => 'Sanchez',
            'document_type' => 'dni',
            'document_number' => '12345678A',
            'email' => 'laura@demo.test',
            'phone' => '600111222',
            'status' => 'active',
            'joined_at' => now()->toDateString(),
        ], $attributes));
    }

    private function memberWithMembership(Tenant $tenant, array $attributes = []): Member
    {
        $member = $this->member($tenant, $attributes);
        $plan = MembershipPlan::create([
            'tenant_id' => $tenant->id,
            'name' => 'Plan '.$member->document_number,
            'description' => 'Acceso completo',
            'price_cents' => 4500,
            'duration_days' => 30,
            'is_active' => true,
        ]);

        Membership::create([
            'tenant_id' => $tenant->id,
            'member_id' => $member->id,
            'membership_plan_id' => $plan->id,
            'starts_on' => now()->toDateString(),
            'ends_on' => now()->addDays(30)->toDateString(),
            'status' => 'active',
            'price_cents' => 4500,
        ]);

        return $member;
    }
}
