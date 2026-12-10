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
            'reason' => 'Sin membresía vigente',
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
        $this->log($tenant, $member, ['granted' => false, 'reason' => 'Sin membresía vigente']);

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

    public function test_attendance_lookup_finds_members_by_partial_document_and_name(): void
    {
        $tenant = $this->tenant();
        $reception = $this->user($tenant, 'reception');
        $laura = $this->memberWithMembership($tenant, ['document_number' => '70123456']);
        $this->member($tenant, [
            'first_name' => 'Carlos',
            'last_name' => 'Ruiz',
            'document_number' => '70999888',
            'email' => 'carlos@demo.test',
        ]);

        $this->actingAs($reception)
            ->getJson('http://demo.localhost/app/access/members?q=7012')
            ->assertOk()
            ->assertJsonCount(1, 'results')
            ->assertJsonPath('results.0.id', $laura->id)
            ->assertJsonPath('results.0.has_active_membership', true)
            ->assertJsonPath('results.0.is_inside', false);

        $this->actingAs($reception)
            ->getJson('http://demo.localhost/app/access/members?q=carl')
            ->assertOk()
            ->assertJsonCount(1, 'results')
            ->assertJsonPath('results.0.has_active_membership', false);

        $this->actingAs($reception)
            ->getJson('http://demo.localhost/app/access/members?q=7')
            ->assertOk()
            ->assertJsonCount(0, 'results');
    }

    public function test_attendance_lookup_is_isolated_by_tenant_and_role(): void
    {
        $tenantA = $this->tenant();
        $tenantB = $this->tenant(['slug' => 'otro', 'domain' => 'otro.localhost']);
        $receptionA = $this->user($tenantA, 'reception');
        $trainerA = $this->user($tenantA, 'trainer', ['email' => 'trainer@demo.test']);
        $this->memberWithMembership($tenantB, ['document_number' => '55555555', 'email' => 'b@demo.test']);

        $this->actingAs($receptionA)
            ->getJson('http://demo.localhost/app/access/members?q=5555')
            ->assertOk()
            ->assertJsonCount(0, 'results');

        $this->actingAs($trainerA)
            ->getJson('http://demo.localhost/app/access/members?q=5555')
            ->assertForbidden();
    }

    public function test_members_receive_sequential_access_codes_and_can_check_in_by_code(): void
    {
        $tenantA = $this->tenant();
        $tenantB = $this->tenant(['slug' => 'otro', 'domain' => 'otro.localhost']);
        $receptionA = $this->user($tenantA, 'reception');

        $first = $this->memberWithMembership($tenantA, ['document_number' => '70000001', 'email' => 'm1@demo.test']);
        $second = $this->memberWithMembership($tenantA, ['document_number' => '70000002', 'email' => 'm2@demo.test']);
        $jumped = $this->memberWithMembership($tenantA, ['document_number' => '70000051', 'email' => 'm51@demo.test', 'access_code' => '051']);
        $afterJump = $this->memberWithMembership($tenantA, ['document_number' => '70000052', 'email' => 'm52@demo.test']);
        $otherTenantFirst = $this->memberWithMembership($tenantB, ['document_number' => '80000001', 'email' => 'b1@demo.test']);

        $this->assertSame('001', $first->access_code);
        $this->assertSame('002', $second->access_code);
        $this->assertSame('051', $jumped->access_code);
        $this->assertSame('052', $afterJump->access_code);
        $this->assertSame('001', $otherTenantFirst->access_code);

        $this->actingAs($receptionA)
            ->getJson('http://demo.localhost/app/access/members?q=052')
            ->assertOk()
            ->assertJsonCount(1, 'results')
            ->assertJsonPath('results.0.id', $afterJump->id)
            ->assertJsonPath('results.0.access_code', '052');

        $this->actingAs($receptionA)
            ->post('http://demo.localhost/app/access', [
                'code' => '52',
                'direction' => 'auto',
                'method' => 'manual',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('access_logs', [
            'tenant_id' => $tenantA->id,
            'member_id' => $afterJump->id,
            'direction' => 'in',
            'granted' => true,
        ]);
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
