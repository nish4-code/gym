<?php

namespace Tests\Feature;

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

class TenantMembersTest extends TestCase
{
    use RefreshDatabase;

    private ?Plan $defaultPlan = null;

    protected function tearDown(): void
    {
        TenantContext::clear();
        parent::tearDown();
    }

    public function test_staff_can_view_members_but_trainers_are_read_only(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $trainer = $this->user($tenant, 'trainer');
        $memberRole = $this->user($tenant, 'member');

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/members')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/members/index')
                ->where('can_create', true)
                ->where('can_manage_plans', true));

        $this->actingAs($trainer)
            ->get('http://demo.localhost/app/members')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/members/index')
                ->where('can_create', false)
                ->where('can_manage_plans', false));

        $this->actingAs($trainer)
            ->post('http://demo.localhost/app/members', $this->memberPayload())
            ->assertForbidden();

        $this->actingAs($memberRole)
            ->get('http://demo.localhost/app/members')
            ->assertForbidden();
    }

    public function test_reception_can_register_a_member_with_an_initial_membership(): void
    {
        $tenant = $this->tenant();
        $reception = $this->user($tenant, 'reception');
        $plan = $this->membershipPlan($tenant, ['duration_days' => 30, 'price_cents' => 4500]);

        $startsOn = now()->toDateString();

        $this->actingAs($reception)
            ->post('http://demo.localhost/app/members', [
                ...$this->memberPayload(),
                'membership_plan_id' => $plan->id,
                'starts_on' => $startsOn,
            ])
            ->assertRedirect();

        $member = Member::where('document_number', '12345678A')->firstOrFail();

        $this->assertSame($tenant->id, $member->tenant_id);
        $this->assertSame('Laura', $member->first_name);
        $this->assertSame('active', $member->status->value);

        $membership = Membership::where('member_id', $member->id)->firstOrFail();

        $this->assertSame($startsOn, $membership->starts_on->toDateString());
        $this->assertSame(now()->addDays(30)->toDateString(), $membership->ends_on->toDateString());
        $this->assertSame(4500, $membership->price_cents);

        $this->assertDatabaseHas('audit_logs', ['action' => 'member.created', 'tenant_id' => $tenant->id]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'membership.created', 'tenant_id' => $tenant->id]);
    }

    public function test_member_registration_is_blocked_by_the_plan_limit(): void
    {
        $tenant = $this->tenant(['plan_id' => $this->plan(['max_members' => 1])->id]);
        $admin = $this->user($tenant, 'admin');
        $this->member($tenant, ['document_number' => '99999999Z']);

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/members', $this->memberPayload())
            ->assertSessionHasErrors('plan');

        $this->assertDatabaseMissing('members', ['document_number' => '12345678A']);
    }

    public function test_reception_cannot_delete_but_a_manager_can(): void
    {
        $tenant = $this->tenant();
        $reception = $this->user($tenant, 'reception');
        $manager = $this->user($tenant, 'manager');
        $member = $this->member($tenant);

        $this->actingAs($reception)
            ->delete("http://demo.localhost/app/members/{$member->id}")
            ->assertForbidden();

        $this->assertDatabaseHas('members', ['id' => $member->id, 'deleted_at' => null]);

        $this->actingAs($manager)
            ->delete("http://demo.localhost/app/members/{$member->id}")
            ->assertRedirect('/app/members');

        $this->assertSoftDeleted('members', ['id' => $member->id]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'member.removed', 'tenant_id' => $tenant->id]);
    }

    public function test_membership_assignment_and_cancellation_are_audited(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $member = $this->member($tenant);
        $plan = $this->membershipPlan($tenant);

        $this->actingAs($admin)
            ->post("http://demo.localhost/app/members/{$member->id}/memberships", [
                'membership_plan_id' => $plan->id,
                'starts_on' => now()->toDateString(),
                'notes' => 'Alta inicial',
            ])
            ->assertRedirect();

        $membership = Membership::where('member_id', $member->id)->firstOrFail();

        $this->assertSame('active', $membership->status->value);
        $this->assertDatabaseHas('audit_logs', ['action' => 'membership.created']);

        $this->actingAs($admin)
            ->delete("http://demo.localhost/app/members/{$member->id}/memberships/{$membership->id}")
            ->assertRedirect();

        $membership->refresh();

        $this->assertSame('cancelled', $membership->status->value);
        $this->assertNotNull($membership->cancelled_at);
        $this->assertDatabaseHas('audit_logs', ['action' => 'membership.cancelled']);
    }

    public function test_overlapping_memberships_are_rejected(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $member = $this->member($tenant);
        $plan = $this->membershipPlan($tenant);

        $this->membership($tenant, $member, $plan, [
            'starts_on' => now()->subDays(5)->toDateString(),
            'ends_on' => now()->addDays(20)->toDateString(),
        ]);

        $this->actingAs($admin)
            ->post("http://demo.localhost/app/members/{$member->id}/memberships", [
                'membership_plan_id' => $plan->id,
                'starts_on' => now()->toDateString(),
            ])
            ->assertSessionHasErrors('starts_on');

        $this->assertSame(1, Membership::where('member_id', $member->id)->count());
    }

    public function test_members_are_isolated_by_tenant(): void
    {
        $tenantA = $this->tenant();
        $tenantB = $this->tenant(['slug' => 'otro', 'domain' => 'otro.localhost']);
        $adminA = $this->user($tenantA, 'admin');
        $memberA = $this->member($tenantA);
        $memberB = $this->member($tenantB, [
            'document_number' => '87654321B',
            'email' => 'otro@demo.test',
        ]);

        $this->actingAs($adminA)
            ->get("http://demo.localhost/app/members/{$memberB->id}")
            ->assertNotFound();

        $this->actingAs($adminA)
            ->patch("http://demo.localhost/app/members/{$memberB->id}", [
                'first_name' => 'Intruso',
                'last_name' => 'Demo',
                'document_type' => 'dni',
                'document_number' => '87654321B',
                'status' => 'active',
                'joined_at' => now()->toDateString(),
            ])
            ->assertNotFound();

        $this->actingAs($adminA)
            ->get('http://demo.localhost/app/members')
            ->assertInertia(fn (Assert $page) => $page
                ->has('members.data', 1)
                ->where('members.data.0.id', $memberA->id));
    }

    public function test_membership_plans_are_managed_by_admins_and_managers(): void
    {
        $tenant = $this->tenant();
        $reception = $this->user($tenant, 'reception');
        $manager = $this->user($tenant, 'manager');

        $this->actingAs($reception)
            ->get('http://demo.localhost/app/membership-plans')
            ->assertForbidden();

        $this->actingAs($manager)
            ->post('http://demo.localhost/app/membership-plans', [
                'name' => 'Mensual',
                'description' => 'Acceso completo',
                'price_cents' => 4500,
                'duration_days' => 30,
                'is_active' => true,
            ])
            ->assertRedirect('/app/membership-plans');

        $this->assertDatabaseHas('membership_plans', [
            'tenant_id' => $tenant->id,
            'name' => 'Mensual',
        ]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'membership_plan.created']);

        $plan = MembershipPlan::where('name', 'Mensual')->firstOrFail();
        $member = $this->member($tenant);
        $this->membership($tenant, $member, $plan);

        $this->actingAs($manager)
            ->delete("http://demo.localhost/app/membership-plans/{$plan->id}")
            ->assertRedirect();

        $this->assertDatabaseHas('membership_plans', ['id' => $plan->id, 'deleted_at' => null]);
    }

    public function test_members_module_must_be_enabled_for_the_tenant(): void
    {
        $tenant = $this->tenant(['modules' => ['payments']]);
        $admin = $this->user($tenant, 'admin');

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/members')
            ->assertNotFound();
    }

    public function test_members_can_be_exported_as_csv(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $this->member($tenant);

        $response = $this->actingAs($admin)->get('http://demo.localhost/app/members/export');

        $response->assertOk();
        $response->assertHeader('content-type', 'text/csv; charset=UTF-8');
        $this->assertStringContainsString('Laura', $response->streamedContent());
        $this->assertDatabaseHas('audit_logs', ['action' => 'members.exported', 'tenant_id' => $tenant->id]);
    }

    public function test_dashboard_shares_member_permissions_and_stats(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $reception = $this->user($tenant, 'reception');
        $trainer = $this->user($tenant, 'trainer');
        $member = $this->member($tenant);
        $plan = $this->membershipPlan($tenant);

        $this->membership($tenant, $member, $plan, [
            'starts_on' => now()->subDays(2)->toDateString(),
            'ends_on' => now()->addDays(5)->toDateString(),
        ]);

        $this->actingAs($admin)
            ->get('http://demo.localhost/app')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.permissions.view_members', true)
                ->where('auth.user.permissions.manage_members', true)
                ->where('auth.user.permissions.delete_members', true)
                ->where('memberStats.total', 1)
                ->where('memberStats.active', 1)
                ->where('memberStats.with_membership', 1)
                ->where('memberStats.expiring', 1));

        $this->actingAs($reception)
            ->get('http://demo.localhost/app')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.permissions.manage_members', true)
                ->where('auth.user.permissions.delete_members', false));

        $this->actingAs($trainer)
            ->get('http://demo.localhost/app')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.permissions.view_members', true)
                ->where('auth.user.permissions.manage_members', false));
    }

    private function memberPayload(): array
    {
        return [
            'first_name' => 'Laura',
            'last_name' => 'Sanchez',
            'document_type' => 'dni',
            'document_number' => '12345678A',
            'email' => 'laura@demo.test',
            'phone' => '600111222',
            'birthdate' => now()->subYears(30)->toDateString(),
            'gender' => 'female',
            'address' => 'Calle Mayor 1',
            'emergency_contact_name' => 'Ana Sanchez',
            'emergency_contact_phone' => '600333444',
            'notes' => 'Sin lesiones',
            'status' => 'active',
            'joined_at' => now()->toDateString(),
        ];
    }

    public function test_members_can_be_filtered_by_recent_attendance_and_plan_validity(): void
    {
        $tenant = $this->tenant();
        $reception = $this->user($tenant, 'reception');
        $plan = $this->membershipPlan($tenant);

        $absentMember = $this->member($tenant, [
            'first_name' => 'Ausente',
            'document_number' => '70000001',
            'joined_at' => now()->subDays(20)->toDateString(),
        ]);
        $this->membership($tenant, $absentMember, $plan, [
            'starts_on' => now()->subDays(10)->toDateString(),
            'ends_on' => now()->addDays(20)->toDateString(),
        ]);
        AccessLog::create([
            'tenant_id' => $tenant->id,
            'member_id' => $absentMember->id,
            'registered_by' => $reception->id,
            'direction' => 'in',
            'method' => 'qr',
            'granted' => true,
            'checked_in_at' => now()->subDays(4),
        ]);

        $expiringMember = $this->member($tenant, [
            'first_name' => 'PorVencer',
            'document_number' => '70000002',
            'joined_at' => now()->subDays(25)->toDateString(),
        ]);
        $this->membership($tenant, $expiringMember, $plan, [
            'starts_on' => now()->subDays(25)->toDateString(),
            'ends_on' => now()->addDays(4)->toDateString(),
        ]);
        AccessLog::create([
            'tenant_id' => $tenant->id,
            'member_id' => $expiringMember->id,
            'registered_by' => $reception->id,
            'direction' => 'in',
            'method' => 'qr',
            'granted' => true,
            'checked_in_at' => now()->subHours(2),
        ]);

        $expiredMember = $this->member($tenant, [
            'first_name' => 'Vencido',
            'document_number' => '70000003',
            'joined_at' => now()->subDays(40)->toDateString(),
        ]);
        $this->membership($tenant, $expiredMember, $plan, [
            'starts_on' => now()->subDays(40)->toDateString(),
            'ends_on' => now()->subDays(10)->toDateString(),
        ]);

        $this->actingAs($reception)
            ->get('http://demo.localhost/app/members?segment=absent_3_days')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('retention.absent_3_days', 1)
                ->where('retention.expiring_soon', 1)
                ->where('retention.expired', 1)
                ->where('retention.active_recent', 1)
                ->has('members.data', 1)
                ->where('members.data.0.id', $absentMember->id)
                ->where('members.data.0.is_absent_3_days', true));

        $this->actingAs($reception)
            ->get('http://demo.localhost/app/members?segment=expiring_soon')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('members.data', 1)
                ->where('members.data.0.id', $expiringMember->id)
                ->where('members.data.0.is_expiring_soon', true));

        $this->actingAs($reception)
            ->get('http://demo.localhost/app/members?segment=expired')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('members.data', 1)
                ->where('members.data.0.id', $expiredMember->id));

        $this->actingAs($reception)
            ->get('http://demo.localhost/app/members?segment=active_recent')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('members.data', 1)
                ->where('members.data.0.id', $expiringMember->id));
    }

    public function test_member_show_includes_monthly_attendance_calendar(): void
    {
        $tenant = $this->tenant();
        $reception = $this->user($tenant, 'reception');
        $plan = $this->membershipPlan($tenant);
        $member = $this->member($tenant, [
            'document_number' => '70000099',
            'joined_at' => now()->subDays(10)->toDateString(),
        ]);

        $this->membership($tenant, $member, $plan, [
            'starts_on' => now()->startOfMonth()->toDateString(),
            'ends_on' => now()->endOfMonth()->toDateString(),
        ]);

        AccessLog::create([
            'tenant_id' => $tenant->id,
            'member_id' => $member->id,
            'registered_by' => $reception->id,
            'direction' => 'in',
            'method' => 'qr',
            'granted' => true,
            'checked_in_at' => now()->startOfMonth()->addHours(9),
        ]);

        $this->actingAs($reception)
            ->get("http://demo.localhost/app/members/{$member->id}?month=".now()->format('Y-m'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('attendance_calendar.month', now()->format('Y-m'))
                ->where('attendance_calendar.stats.attended_days', 1)
                ->where('attendance_calendar.days.0.status', 'attended')
                ->has('attendance_calendar.days.0.entries', 1));
    }

    public function test_two_for_one_promotion_activates_both_members_with_a_single_invoice(): void
    {
        $tenant = $this->tenant();
        $reception = $this->user($tenant, 'reception');
        $promoPlan = $this->membershipPlan($tenant, [
            'name' => 'Plan 2x1',
            'price_cents' => 10000,
            'duration_days' => 30,
            'included_members' => 2,
        ]);

        $titular = $this->member($tenant, [
            'first_name' => 'Clinio',
            'last_name' => 'Rayme',
            'document_number' => '74446977',
        ]);
        $companion = $this->member($tenant, [
            'first_name' => 'Laura',
            'last_name' => 'Sanchez',
            'document_number' => '74446978',
            'email' => 'laura2@demo.test',
        ]);

        $this->actingAs($reception)
            ->post("http://demo.localhost/app/members/{$titular->id}/memberships", [
                'membership_plan_id' => $promoPlan->id,
                'starts_on' => now()->toDateString(),
                'companion_member_ids' => [$companion->id],
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame(2, Membership::withoutGlobalScopes()->where('tenant_id', $tenant->id)->count());

        $titularMembership = Membership::withoutGlobalScopes()->where('member_id', $titular->id)->first();
        $companionMembership = Membership::withoutGlobalScopes()->where('member_id', $companion->id)->first();

        $this->assertSame(10000, $titularMembership->price_cents);
        $this->assertSame(0, $companionMembership->price_cents);
        $this->assertSame($titularMembership->id, $companionMembership->parent_membership_id);

        $this->assertSame(1, \App\Models\Invoice::withoutGlobalScopes()->where('tenant_id', $tenant->id)->count());
        $invoice = \App\Models\Invoice::withoutGlobalScopes()->where('tenant_id', $tenant->id)->first();
        $this->assertSame(10000, $invoice->amount_cents);
        $this->assertStringContainsString('Clinio Rayme + Laura Sanchez', $invoice->concept);
    }

    public function test_two_for_one_promotion_can_register_new_companion_inline(): void
    {
        $tenant = $this->tenant();
        $reception = $this->user($tenant, 'reception');
        $promoPlan = $this->membershipPlan($tenant, [
            'name' => 'Plan Bienvenida 2x1',
            'price_cents' => 14000,
            'duration_days' => 30,
            'included_members' => 2,
        ]);

        $titular = $this->member($tenant, [
            'first_name' => 'Clinio',
            'last_name' => 'Rayme',
            'document_number' => '74446977',
        ]);

        $this->actingAs($reception)
            ->post("http://demo.localhost/app/members/{$titular->id}/memberships", [
                'membership_plan_id' => $promoPlan->id,
                'starts_on' => now()->toDateString(),
                'new_companions' => [
                    [
                        'first_name' => 'Andrea',
                        'last_name' => 'Vega',
                        'document_number' => '75551122',
                        'phone' => '999888777',
                    ],
                ],
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $newCompanion = Member::withoutGlobalScopes()
            ->where('tenant_id', $tenant->id)
            ->where('document_number', '75551122')
            ->first();

        $this->assertNotNull($newCompanion);
        $this->assertSame(2, Membership::withoutGlobalScopes()->where('tenant_id', $tenant->id)->count());
        $this->assertSame(1, \App\Models\Invoice::withoutGlobalScopes()->where('tenant_id', $tenant->id)->count());

        $invoice = \App\Models\Invoice::withoutGlobalScopes()->where('tenant_id', $tenant->id)->first();
        $this->assertSame(14000, $invoice->amount_cents);
        $this->assertStringContainsString('Clinio Rayme + Andrea Vega', $invoice->concept);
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

    private function membershipPlan(Tenant $tenant, array $attributes = []): MembershipPlan
    {
        return MembershipPlan::create(array_merge([
            'tenant_id' => $tenant->id,
            'name' => 'Mensual',
            'description' => 'Acceso completo',
            'price_cents' => 4500,
            'duration_days' => 30,
            'is_active' => true,
        ], $attributes));
    }

    private function membership(Tenant $tenant, Member $member, MembershipPlan $plan, array $attributes = []): Membership
    {
        return Membership::create(array_merge([
            'tenant_id' => $tenant->id,
            'member_id' => $member->id,
            'membership_plan_id' => $plan->id,
            'starts_on' => now()->toDateString(),
            'ends_on' => now()->addDays(29)->toDateString(),
            'status' => 'active',
            'price_cents' => $plan->price_cents,
        ], $attributes));
    }
}
