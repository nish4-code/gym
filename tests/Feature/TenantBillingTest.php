<?php

namespace Tests\Feature;

use App\Enums\InvoiceStatus;
use App\Models\CashMovement;
use App\Models\CashSession;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Membership;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Tenant;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TenantBillingTest extends TestCase
{
    use RefreshDatabase;

    private ?Plan $defaultPlan = null;

    protected function tearDown(): void
    {
        TenantContext::clear();
        parent::tearDown();
    }

    public function test_billing_is_available_to_staff_that_handles_payments(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $reception = $this->user($tenant, 'reception');
        $trainer = $this->user($tenant, 'trainer');
        $memberRole = $this->user($tenant, 'member');

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/invoices')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/invoices/index')
                ->where('can_manage', true)
                ->where('can_manage_cash', true));

        $this->actingAs($reception)
            ->get('http://demo.localhost/app/invoices')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/invoices/index')
                ->where('can_manage', true));

        $this->actingAs($reception)
            ->get('http://demo.localhost/app/cash')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/cash/index')
                ->where('can_manage_cash', true)
                ->where('can_close_cash', false));

        $this->actingAs($trainer)->get('http://demo.localhost/app/invoices')->assertForbidden();
        $this->actingAs($trainer)->get('http://demo.localhost/app/cash')->assertForbidden();
        $this->actingAs($memberRole)->get('http://demo.localhost/app/invoices')->assertForbidden();
    }

    public function test_membership_assignment_issues_an_invoice(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $member = $this->member($tenant);
        $plan = $this->membershipPlan($tenant, ['price_cents' => 4500]);

        $this->actingAs($admin)
            ->post("http://demo.localhost/app/members/{$member->id}/memberships", [
                'membership_plan_id' => $plan->id,
                'starts_on' => now()->toDateString(),
            ])
            ->assertRedirect();

        $membership = Membership::where('member_id', $member->id)->firstOrFail();
        $invoice = Invoice::where('membership_id', $membership->id)->firstOrFail();

        $this->assertSame($tenant->id, $invoice->tenant_id);
        $this->assertSame($member->id, $invoice->member_id);
        $this->assertSame(4500, $invoice->amount_cents);
        $this->assertSame(InvoiceStatus::Pending, $invoice->status);
        $this->assertMatchesRegularExpression('/^REC-\d{4}-\d{5}$/', $invoice->number);
        $this->assertDatabaseHas('audit_logs', ['action' => 'invoice.created', 'tenant_id' => $tenant->id]);
    }

    public function test_payments_can_be_partial_and_close_the_invoice_balance(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $invoice = $this->invoice($tenant, $this->member($tenant), ['amount_cents' => 4500]);

        $this->actingAs($admin)
            ->post("http://demo.localhost/app/invoices/{$invoice->id}/payments", [
                'amount_cents' => 2000,
                'method' => 'card',
                'reference' => 'TPV-1',
            ])
            ->assertRedirect();

        $invoice->refresh();

        $this->assertSame(InvoiceStatus::Pending, $invoice->status);
        $this->assertSame(2000, $invoice->paidCents());
        $this->assertSame(2500, $invoice->balanceCents());

        $this->actingAs($admin)
            ->post("http://demo.localhost/app/invoices/{$invoice->id}/payments", [
                'amount_cents' => 2500,
                'method' => 'cash',
            ])
            ->assertRedirect();

        $invoice->refresh();

        $this->assertSame(InvoiceStatus::Paid, $invoice->status);
        $this->assertNotNull($invoice->paid_at);
        $this->assertSame(0, $invoice->balanceCents());
        $this->assertSame(2, Payment::where('invoice_id', $invoice->id)->count());
        $this->assertDatabaseHas('audit_logs', ['action' => 'payment.created', 'tenant_id' => $tenant->id]);

        $this->actingAs($admin)
            ->post("http://demo.localhost/app/invoices/{$invoice->id}/payments", [
                'amount_cents' => 100,
                'method' => 'cash',
            ])
            ->assertSessionHasErrors('amount_cents');
    }

    public function test_invoices_can_be_reminded_and_cancelled(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $member = $this->member($tenant);
        $invoice = $this->invoice($tenant, $member, [
            'due_date' => now()->subDays(5)->toDateString(),
        ]);

        $this->actingAs($admin)
            ->post("http://demo.localhost/app/invoices/{$invoice->id}/reminder")
            ->assertRedirect();

        $invoice->refresh();

        $this->assertNotNull($invoice->reminder_sent_at);
        $this->assertSame(InvoiceStatus::Overdue, $invoice->effectiveStatus());
        $this->assertDatabaseHas('audit_logs', ['action' => 'invoice.reminder_sent']);

        $this->actingAs($admin)
            ->delete("http://demo.localhost/app/invoices/{$invoice->id}")
            ->assertRedirect();

        $invoice->refresh();

        $this->assertSame(InvoiceStatus::Cancelled, $invoice->status);
        $this->assertNotNull($invoice->cancelled_at);
        $this->assertDatabaseHas('audit_logs', ['action' => 'invoice.cancelled']);

        $paidInvoice = $this->invoice($tenant, $member, ['amount_cents' => 3000]);
        $this->actingAs($admin)->post("http://demo.localhost/app/invoices/{$paidInvoice->id}/payments", [
            'amount_cents' => 1000,
            'method' => 'cash',
        ]);

        $this->actingAs($admin)
            ->delete("http://demo.localhost/app/invoices/{$paidInvoice->id}")
            ->assertSessionHas('error');

        $this->assertSame(InvoiceStatus::Pending, $paidInvoice->fresh()->status);
    }

    public function test_cash_session_flow_computes_the_expected_and_the_difference(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/cash', [
                'opening_cents' => 10000,
                'notes' => 'Turno de manana',
            ])
            ->assertRedirect();

        $session = CashSession::firstOrFail();

        $this->assertSame('open', $session->status->value);
        $this->assertSame($admin->id, $session->opened_by);

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/cash', ['opening_cents' => 5000])
            ->assertSessionHasErrors('opening_cents');

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/cash/movements', [
                'type' => 'income',
                'concept' => 'Venta de camiseta',
                'amount_cents' => 5000,
            ])
            ->assertRedirect();

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/cash/movements', [
                'type' => 'expense',
                'concept' => 'Compra de material',
                'amount_cents' => 2000,
            ])
            ->assertRedirect();

        $this->assertSame(13000, $session->fresh()->expectedCents());
        $this->assertSame(2, CashMovement::count());

        $this->actingAs($admin)
            ->post("http://demo.localhost/app/cash/{$session->id}/close", [
                'counted_cents' => 12000,
                'notes' => 'Falta cambio',
            ])
            ->assertRedirect();

        $session->refresh();

        $this->assertSame('closed', $session->status->value);
        $this->assertSame(13000, $session->expected_cents);
        $this->assertSame(12000, $session->counted_cents);
        $this->assertSame(-1000, $session->difference_cents);
        $this->assertSame($admin->id, $session->closed_by);
        $this->assertDatabaseHas('audit_logs', ['action' => 'cash.opened']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'cash.movement_created']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'cash.closed']);
    }

    public function test_cash_payments_are_added_to_the_open_session(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $session = $this->cashSession($tenant, ['opening_cents' => 10000]);
        $invoice = $this->invoice($tenant, $this->member($tenant), ['amount_cents' => 4500]);

        $this->actingAs($admin)
            ->post("http://demo.localhost/app/invoices/{$invoice->id}/payments", [
                'amount_cents' => 4500,
                'method' => 'cash',
            ])
            ->assertRedirect();

        $payment = Payment::where('invoice_id', $invoice->id)->firstOrFail();

        $this->assertSame($session->id, $payment->cash_session_id);
        $this->assertSame(14500, $session->fresh()->expectedCents());
        $this->assertDatabaseHas('cash_movements', [
            'cash_session_id' => $session->id,
            'payment_id' => $payment->id,
            'type' => 'income',
            'amount_cents' => 4500,
        ]);
    }

    public function test_overdue_invoices_are_filtered_by_effective_status(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $member = $this->member($tenant);

        $this->invoice($tenant, $member, [
            'number' => 'REC-2026-00001',
            'due_date' => now()->subDay()->toDateString(),
        ]);
        $this->invoice($tenant, $member, [
            'number' => 'REC-2026-00002',
            'due_date' => now()->addDay()->toDateString(),
        ]);
        $this->invoice($tenant, $member, [
            'number' => 'REC-2026-00003',
            'status' => InvoiceStatus::Paid->value,
            'paid_at' => now(),
        ]);

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/invoices?status=overdue')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/invoices/index')
                ->has('invoices.data', 1)
                ->where('invoices.data.0.status', 'overdue')
                ->where('stats.overdue_count', 1)
                ->where('stats.pending_cents', 4500));
    }

    public function test_billing_data_is_isolated_by_tenant(): void
    {
        $tenantA = $this->tenant();
        $tenantB = $this->tenant(['slug' => 'otro', 'domain' => 'otro.localhost']);
        $adminA = $this->user($tenantA, 'admin');
        $memberA = $this->member($tenantA);
        $memberB = $this->member($tenantB, ['document_number' => '87654321B', 'email' => 'otro@demo.test']);

        $invoiceA = $this->invoice($tenantA, $memberA, ['number' => 'REC-2026-00001']);
        $invoiceB = $this->invoice($tenantB, $memberB, ['number' => 'REC-2026-00002']);
        $sessionB = $this->cashSession($tenantB);

        $this->actingAs($adminA)
            ->get("http://demo.localhost/app/invoices/{$invoiceB->id}")
            ->assertNotFound();

        $this->actingAs($adminA)
            ->post("http://demo.localhost/app/invoices/{$invoiceB->id}/payments", [
                'amount_cents' => 1000,
                'method' => 'cash',
            ])
            ->assertNotFound();

        $this->actingAs($adminA)
            ->delete("http://demo.localhost/app/invoices/{$invoiceB->id}")
            ->assertNotFound();

        $this->actingAs($adminA)
            ->post("http://demo.localhost/app/cash/{$sessionB->id}/close", [
                'counted_cents' => 0,
            ])
            ->assertNotFound();

        $this->actingAs($adminA)
            ->get('http://demo.localhost/app/invoices')
            ->assertInertia(fn (Assert $page) => $page
                ->has('invoices.data', 1)
                ->where('invoices.data.0.id', $invoiceA->id));
    }

    public function test_payments_module_must_be_enabled_for_the_tenant(): void
    {
        $tenant = $this->tenant(['modules' => ['members']]);
        $admin = $this->user($tenant, 'admin');

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/invoices')
            ->assertNotFound();

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/cash')
            ->assertNotFound();
    }

    public function test_dashboard_shares_billing_permissions_and_stats(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $reception = $this->user($tenant, 'reception');
        $trainer = $this->user($tenant, 'trainer');
        $member = $this->member($tenant);

        $this->invoice($tenant, $member, [
            'number' => 'REC-2026-00001',
            'amount_cents' => 4500,
            'due_date' => now()->addDay()->toDateString(),
        ]);
        $this->invoice($tenant, $member, [
            'number' => 'REC-2026-00002',
            'amount_cents' => 3000,
            'due_date' => now()->subDay()->toDateString(),
        ]);
        $paid = $this->invoice($tenant, $member, [
            'number' => 'REC-2026-00003',
            'amount_cents' => 5000,
            'status' => InvoiceStatus::Paid->value,
            'paid_at' => now(),
        ]);
        Payment::create([
            'tenant_id' => $tenant->id,
            'invoice_id' => $paid->id,
            'member_id' => $member->id,
            'amount_cents' => 5000,
            'method' => 'card',
            'paid_at' => now(),
        ]);

        $this->actingAs($admin)
            ->get('http://demo.localhost/app')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.permissions.view_billing', true)
                ->where('auth.user.permissions.manage_cash', true)
                ->where('auth.user.permissions.close_cash', true)
                ->where('billingStats.pending_cents', 4500)
                ->where('billingStats.overdue_cents', 3000)
                ->where('billingStats.overdue_count', 1)
                ->where('billingStats.collected_cents', 5000)
                ->where('billingStats.total', 3));

        $this->actingAs($reception)
            ->get('http://demo.localhost/app')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.permissions.view_billing', true)
                ->where('auth.user.permissions.close_cash', false));

        $this->actingAs($trainer)
            ->get('http://demo.localhost/app')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.permissions.view_billing', false)
                ->where('billingStats', null));
    }

    private function invoice(Tenant $tenant, Member $member, array $attributes = []): Invoice
    {
        $sequence = Invoice::withoutGlobalScopes()->where('tenant_id', $tenant->id)->count() + 1;

        return Invoice::create(array_merge([
            'tenant_id' => $tenant->id,
            'member_id' => $member->id,
            'number' => 'REC-2026-'.str_pad((string) $sequence, 5, '0', STR_PAD_LEFT),
            'concept' => 'Membresia Mensual',
            'amount_cents' => 4500,
            'issue_date' => now()->toDateString(),
            'due_date' => now()->toDateString(),
            'status' => InvoiceStatus::Pending->value,
        ], $attributes));
    }

    private function cashSession(Tenant $tenant, array $attributes = []): CashSession
    {
        return CashSession::create(array_merge([
            'tenant_id' => $tenant->id,
            'status' => 'open',
            'opened_at' => now(),
            'opening_cents' => 0,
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
}
