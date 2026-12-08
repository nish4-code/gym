<?php

namespace Tests\Feature;

use App\Enums\BookingStatus;
use App\Enums\ClassSessionStatus;
use App\Models\ClassBooking;
use App\Models\ClassSession;
use App\Models\GymClass;
use App\Models\Member;
use App\Models\Membership;
use App\Models\MembershipPlan;
use App\Models\Plan;
use App\Models\Tenant;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TenantClassesTest extends TestCase
{
    use RefreshDatabase;

    private ?Plan $defaultPlan = null;

    protected function tearDown(): void
    {
        TenantContext::clear();
        parent::tearDown();
    }

    public function test_staff_can_view_the_agenda_and_permissions_are_role_based(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $trainer = $this->user($tenant, 'trainer');
        $reception = $this->user($tenant, 'reception');
        $memberRole = $this->user($tenant, 'member');

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/classes')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/classes/index')
                ->where('can_manage_classes', true)
                ->where('can_manage_bookings', true)
                ->where('can_view_access', true));

        $this->actingAs($trainer)
            ->get('http://demo.localhost/app/classes')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/classes/index')
                ->where('can_manage_classes', false)
                ->where('can_manage_bookings', false)
                ->where('can_manage_attendance', true));

        $this->actingAs($reception)
            ->get('http://demo.localhost/app/classes')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/classes/index')
                ->where('can_manage_classes', false)
                ->where('can_manage_bookings', true));

        $this->actingAs($memberRole)
            ->get('http://demo.localhost/app/classes')
            ->assertForbidden();

        $this->actingAs($reception)
            ->post('http://demo.localhost/app/classes', $this->classPayload())
            ->assertForbidden();

        $this->actingAs($trainer)
            ->post('http://demo.localhost/app/classes/sessions', $this->sessionPayload($this->gymClass($tenant)))
            ->assertForbidden();
    }

    public function test_admin_can_manage_the_class_catalog(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/classes', $this->classPayload())
            ->assertRedirect();

        $gymClass = GymClass::firstOrFail();

        $this->assertSame($tenant->id, $gymClass->tenant_id);
        $this->assertSame('Spinning', $gymClass->name);
        $this->assertSame(45, $gymClass->duration_minutes);
        $this->assertDatabaseHas('audit_logs', ['action' => 'class.created', 'tenant_id' => $tenant->id]);

        $this->actingAs($admin)
            ->patch("http://demo.localhost/app/classes/{$gymClass->id}", [
                ...$this->classPayload(),
                'name' => 'Spinning Pro',
                'capacity' => 25,
            ])
            ->assertRedirect();

        $this->assertSame('Spinning Pro', $gymClass->fresh()->name);
        $this->assertSame(25, $gymClass->fresh()->capacity);
        $this->assertDatabaseHas('audit_logs', ['action' => 'class.updated']);

        $this->actingAs($admin)
            ->delete("http://demo.localhost/app/classes/{$gymClass->id}")
            ->assertRedirect();

        $this->assertNull(GymClass::find($gymClass->id));
        $this->assertSoftDeleted('gym_classes', ['id' => $gymClass->id]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'class.deleted']);
    }

    public function test_admin_can_schedule_a_session_and_the_end_time_is_computed(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $trainer = $this->user($tenant, 'trainer');
        $gymClass = $this->gymClass($tenant, ['duration_minutes' => 45]);
        $startsAt = now()->addDay()->setTime(10, 0);

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/classes/sessions', [
                'gym_class_id' => $gymClass->id,
                'trainer_id' => $trainer->id,
                'room' => 'Sala 1',
                'starts_at' => $startsAt->format('Y-m-d\TH:i'),
                'capacity' => 12,
            ])
            ->assertRedirect();

        $session = ClassSession::firstOrFail();

        $this->assertSame($tenant->id, $session->tenant_id);
        $this->assertSame($trainer->id, $session->trainer_id);
        $this->assertSame(ClassSessionStatus::Scheduled, $session->status);
        $this->assertSame(12, $session->capacity);
        $this->assertSame($startsAt->addMinutes(45)->format('Y-m-d H:i'), $session->ends_at->format('Y-m-d H:i'));
        $this->assertDatabaseHas('audit_logs', ['action' => 'class_session.created']);

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/classes/sessions', [
                ...$this->sessionPayload($gymClass),
                'starts_at' => now()->subHour()->format('Y-m-d\TH:i'),
            ])
            ->assertSessionHasErrors('starts_at');
    }

    public function test_bookings_require_an_active_membership_and_respect_capacity(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $gymClass = $this->gymClass($tenant, ['capacity' => 1]);
        $session = $this->classSession($tenant, $gymClass, ['capacity' => 1]);
        $first = $this->memberWithMembership($tenant, [
            'document_number' => '11111111A',
            'email' => 'primero@demo.test',
        ]);
        $second = $this->memberWithMembership($tenant, [
            'document_number' => '22222222B',
            'email' => 'segundo@demo.test',
        ]);
        $withoutMembership = $this->member($tenant, [
            'document_number' => '33333333C',
            'email' => 'tercero@demo.test',
        ]);

        $this->actingAs($admin)
            ->post("http://demo.localhost/app/classes/sessions/{$session->id}/bookings", [
                'member_id' => $withoutMembership->id,
            ])
            ->assertSessionHasErrors('member_id');

        $this->actingAs($admin)
            ->post("http://demo.localhost/app/classes/sessions/{$session->id}/bookings", [
                'member_id' => $first->id,
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('class_bookings', [
            'class_session_id' => $session->id,
            'member_id' => $first->id,
            'status' => BookingStatus::Booked->value,
        ]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'class_booking.created']);

        $this->actingAs($admin)
            ->post("http://demo.localhost/app/classes/sessions/{$session->id}/bookings", [
                'member_id' => $first->id,
            ])
            ->assertSessionHasErrors('member_id');

        $this->actingAs($admin)
            ->post("http://demo.localhost/app/classes/sessions/{$session->id}/bookings", [
                'member_id' => $second->id,
            ])
            ->assertSessionHasErrors('member_id');

        $booking = ClassBooking::where('member_id', $first->id)->firstOrFail();

        $this->actingAs($admin)
            ->delete("http://demo.localhost/app/classes/bookings/{$booking->id}")
            ->assertRedirect();

        $this->actingAs($admin)
            ->post("http://demo.localhost/app/classes/sessions/{$session->id}/bookings", [
                'member_id' => $first->id,
            ])
            ->assertRedirect();

        $this->assertSame(BookingStatus::Booked, $booking->fresh()->status);
        $this->assertNull($booking->fresh()->cancelled_at);
    }

    public function test_attendance_and_cancellation_are_recorded(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $trainer = $this->user($tenant, 'trainer');
        $gymClass = $this->gymClass($tenant);
        $session = $this->classSession($tenant, $gymClass);
        $member = $this->memberWithMembership($tenant);
        $booking = $this->booking($tenant, $session, $member);

        $this->actingAs($trainer)
            ->patch("http://demo.localhost/app/classes/bookings/{$booking->id}", [
                'status' => BookingStatus::Attended->value,
            ])
            ->assertRedirect();

        $this->assertSame(BookingStatus::Attended, $booking->fresh()->status);
        $this->assertDatabaseHas('audit_logs', ['action' => 'class_booking.attendance']);

        $this->actingAs($admin)
            ->delete("http://demo.localhost/app/classes/bookings/{$booking->id}")
            ->assertRedirect();

        $this->assertSame(BookingStatus::Cancelled, $booking->fresh()->status);
        $this->assertNotNull($booking->fresh()->cancelled_at);
        $this->assertDatabaseHas('audit_logs', ['action' => 'class_booking.cancelled']);

        $this->actingAs($trainer)
            ->patch("http://demo.localhost/app/classes/bookings/{$booking->id}", [
                'status' => BookingStatus::Attended->value,
            ])
            ->assertSessionHas('error');
    }

    public function test_cancelling_a_session_cancels_pending_bookings(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $gymClass = $this->gymClass($tenant);
        $session = $this->classSession($tenant, $gymClass);
        $member = $this->memberWithMembership($tenant);
        $booking = $this->booking($tenant, $session, $member);

        $this->actingAs($admin)
            ->delete("http://demo.localhost/app/classes/sessions/{$session->id}")
            ->assertRedirect();

        $this->assertSame(ClassSessionStatus::Cancelled, $session->fresh()->status);
        $this->assertSame(BookingStatus::Cancelled, $booking->fresh()->status);
        $this->assertNotNull($booking->fresh()->cancelled_at);
        $this->assertDatabaseHas('audit_logs', ['action' => 'class_session.cancelled']);
    }

    public function test_class_data_is_isolated_by_tenant(): void
    {
        $tenantA = $this->tenant();
        $tenantB = $this->tenant(['slug' => 'otro', 'domain' => 'otro.localhost']);
        $adminA = $this->user($tenantA, 'admin');
        $classA = $this->gymClass($tenantA);
        $classB = $this->gymClass($tenantB, ['name' => 'Yoga']);
        $sessionB = $this->classSession($tenantB, $classB);

        $this->actingAs($adminA)
            ->get("http://demo.localhost/app/classes/sessions/{$sessionB->id}")
            ->assertNotFound();

        $this->actingAs($adminA)
            ->patch("http://demo.localhost/app/classes/sessions/{$sessionB->id}", [
                'capacity' => 30,
                'status' => ClassSessionStatus::Scheduled->value,
            ])
            ->assertNotFound();

        $this->actingAs($adminA)
            ->delete("http://demo.localhost/app/classes/sessions/{$sessionB->id}")
            ->assertNotFound();

        $this->actingAs($adminA)
            ->delete("http://demo.localhost/app/classes/{$classB->id}")
            ->assertNotFound();

        $this->actingAs($adminA)
            ->get('http://demo.localhost/app/classes')
            ->assertInertia(fn (Assert $page) => $page
                ->has('classes', 1)
                ->where('classes.0.id', $classA->id));
    }

    public function test_classes_module_must_be_enabled(): void
    {
        $tenant = $this->tenant(['modules' => ['members']]);
        $admin = $this->user($tenant, 'admin');

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/classes')
            ->assertNotFound();

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/classes', $this->classPayload())
            ->assertNotFound();
    }

    public function test_dashboard_shares_class_stats_and_permissions(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $trainer = $this->user($tenant, 'trainer');
        $memberRole = $this->user($tenant, 'member');
        $gymClass = $this->gymClass($tenant);
        $startsAt = now()->startOfDay()->setTime(12, 0);
        $session = $this->classSession($tenant, $gymClass, [
            'starts_at' => $startsAt,
            'ends_at' => $startsAt->copy()->addHour(),
            'capacity' => 10,
        ]);
        $first = $this->memberWithMembership($tenant, [
            'document_number' => '44444444D',
            'email' => 'cuarto@demo.test',
        ]);
        $second = $this->memberWithMembership($tenant, [
            'document_number' => '55555555E',
            'email' => 'quinto@demo.test',
        ]);
        $this->booking($tenant, $session, $first);
        $this->booking($tenant, $session, $second, ['status' => BookingStatus::Attended->value]);

        $this->actingAs($admin)
            ->get('http://demo.localhost/app')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.permissions.view_classes', true)
                ->where('auth.user.permissions.manage_classes', true)
                ->where('classStats.today_sessions', 1)
                ->where('classStats.today_bookings', 2)
                ->where('classStats.occupancy', 20)
                ->where('classStats.active_classes', 1));

        $this->actingAs($trainer)
            ->get('http://demo.localhost/app')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.permissions.view_classes', true)
                ->where('auth.user.permissions.manage_classes', false)
                ->where('classStats.today_sessions', 1));

        $this->actingAs($memberRole)
            ->get('http://demo.localhost/app')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.permissions.view_classes', false)
                ->where('classStats', null));
    }

    private function classPayload(): array
    {
        return [
            'name' => 'Spinning',
            'description' => 'Ciclismo indoor',
            'duration_minutes' => 45,
            'capacity' => 20,
            'is_active' => true,
        ];
    }

    private function sessionPayload(GymClass $gymClass): array
    {
        return [
            'gym_class_id' => $gymClass->id,
            'room' => 'Sala 1',
            'starts_at' => now()->addDay()->setTime(10, 0)->format('Y-m-d\TH:i'),
            'capacity' => 10,
        ];
    }

    private function gymClass(Tenant $tenant, array $attributes = []): GymClass
    {
        return GymClass::create(array_merge([
            'tenant_id' => $tenant->id,
            'name' => 'Spinning',
            'description' => 'Ciclismo indoor',
            'duration_minutes' => 45,
            'capacity' => 20,
            'is_active' => true,
        ], $attributes));
    }

    private function classSession(Tenant $tenant, GymClass $gymClass, array $attributes = []): ClassSession
    {
        $startsAt = $attributes['starts_at'] ?? now()->addDay()->setTime(10, 0);

        return ClassSession::create(array_merge([
            'tenant_id' => $tenant->id,
            'gym_class_id' => $gymClass->id,
            'room' => 'Sala 1',
            'starts_at' => $startsAt,
            'ends_at' => Carbon::parse($startsAt)->addMinutes($gymClass->duration_minutes),
            'capacity' => 10,
            'status' => ClassSessionStatus::Scheduled->value,
        ], $attributes));
    }

    private function booking(Tenant $tenant, ClassSession $session, Member $member, array $attributes = []): ClassBooking
    {
        return ClassBooking::create(array_merge([
            'tenant_id' => $tenant->id,
            'class_session_id' => $session->id,
            'member_id' => $member->id,
            'status' => BookingStatus::Booked->value,
            'booked_at' => now(),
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
