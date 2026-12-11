<?php

namespace Tests\Feature;

use App\Enums\AccessDirection;
use App\Enums\AccessMethod;
use App\Enums\BookingStatus;
use App\Enums\ClassSessionStatus;
use App\Enums\InvoiceStatus;
use App\Enums\PaymentMethod;
use App\Models\AccessLog;
use App\Models\ClassBooking;
use App\Models\ClassSession;
use App\Models\GymClass;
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
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TenantReportsTest extends TestCase
{
    use RefreshDatabase;

    private ?Plan $defaultPlan = null;

    protected function tearDown(): void
    {
        TenantContext::clear();
        parent::tearDown();
    }

    public function test_reports_are_limited_to_admin_and_manager_roles(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $manager = $this->user($tenant, 'manager');
        $reception = $this->user($tenant, 'reception');
        $trainer = $this->user($tenant, 'trainer');
        $member = $this->user($tenant, 'member');

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/reports')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/reports/index')
                ->where('show_billing', true)
                ->where('show_classes', true)
                ->where('show_access', true));

        $this->actingAs($manager)
            ->get('http://demo.localhost/app/reports')
            ->assertOk();

        $this->actingAs($reception)
            ->get('http://demo.localhost/app/reports')
            ->assertForbidden();

        $this->actingAs($trainer)
            ->get('http://demo.localhost/app/reports')
            ->assertForbidden();

        $this->actingAs($member)
            ->get('http://demo.localhost/app/reports')
            ->assertForbidden();

        $this->actingAs($admin)
            ->get('http://demo.localhost/app')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.permissions.view_reports', true));

        $this->actingAs($reception)
            ->get('http://demo.localhost/app')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.permissions.view_reports', false));
    }

    public function test_reports_module_must_be_enabled(): void
    {
        $tenant = $this->tenant(['modules' => ['members', 'payments']]);
        $admin = $this->user($tenant, 'admin');

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/reports')
            ->assertNotFound();

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/reports/export')
            ->assertNotFound();
    }

    public function test_report_metrics_cover_members_billing_classes_and_access(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $period = now()->format('Y-m');

        $active = $this->memberWithMembership($tenant, [
            'document_number' => '11111111A',
            'email' => 'activo@demo.test',
            'joined_at' => now()->startOfMonth()->toDateString(),
        ]);
        $inactive = $this->member($tenant, [
            'document_number' => '22222222B',
            'email' => 'inactivo@demo.test',
            'status' => 'inactive',
            'joined_at' => now()->startOfMonth()->toDateString(),
        ]);

        $firstInvoice = $this->invoice($tenant, $active, [
            'number' => 'F-001',
            'amount_cents' => 5000,
            'status' => InvoiceStatus::Pending->value,
            'issue_date' => now()->startOfMonth()->toDateString(),
            'due_date' => now()->addDays(5)->toDateString(),
        ]);
        $secondInvoice = $this->invoice($tenant, $active, [
            'number' => 'F-002',
            'amount_cents' => 3000,
            'status' => InvoiceStatus::Paid->value,
            'issue_date' => now()->startOfMonth()->toDateString(),
            'due_date' => now()->addDays(5)->toDateString(),
        ]);
        $this->payment($tenant, $firstInvoice, $active, 2000);
        $this->payment($tenant, $secondInvoice, $active, 3000);

        $this->invoice($tenant, $active, [
            'number' => 'F-003',
            'amount_cents' => 1500,
            'status' => InvoiceStatus::Pending->value,
            'issue_date' => now()->subMonth()->startOfMonth()->toDateString(),
            'due_date' => now()->subDays(3)->toDateString(),
        ]);

        $gymClass = $this->gymClass($tenant);
        $session = $this->classSession($tenant, $gymClass, [
            'starts_at' => now()->startOfDay()->setTime(10, 0),
            'ends_at' => now()->startOfDay()->setTime(11, 0),
            'capacity' => 2,
        ]);
        $this->booking($tenant, $session, $active, BookingStatus::Attended->value);
        $this->booking($tenant, $session, $inactive, BookingStatus::NoShow->value);
        $this->booking($tenant, $session, $this->member($tenant, [
            'document_number' => '33333333C',
            'email' => 'tercero@demo.test',
        ]), BookingStatus::Booked->value);

        $this->access($tenant, $active, ['granted' => true]);
        $this->access($tenant, $inactive, ['granted' => true]);
        $this->access($tenant, $active, ['granted' => false, 'reason' => 'Sin membresía vigente']);

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/reports?period='.$period)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/reports/index')
                ->where('period.value', $period)
                ->where('memberStats.new_members', 3)
                ->where('memberStats.active_members', 2)
                ->where('memberStats.memberships_started', 1)
                ->where('memberStats.expiring_memberships', 1)
                ->where('billingStats.invoiced_cents', 8000)
                ->where('billingStats.collected_cents', 5000)
                ->where('billingStats.pending_cents', 3000)
                ->where('billingStats.invoices_count', 2)
                ->where('classStats.sessions', 1)
                ->where('classStats.bookings', 2)
                ->where('classStats.attended', 1)
                ->where('classStats.no_shows', 1)
                ->where('classStats.capacity', 2)
                ->where('classStats.occupancy', 100)
                ->where('classStats.attendance_rate', 50)
                ->where('accessStats.entries', 2)
                ->where('accessStats.denied', 1)
                ->where('accessStats.unique_members', 2)
                ->has('series', 6)
                ->has('topClasses', 1)
                ->where('topClasses.0.name', 'Spinning')
                ->where('topClasses.0.bookings', 2)
                ->where('topClasses.0.attended', 1)
                ->where('alerts.expiring.count', 1)
                ->where('alerts.overdue.count', 1)
                ->where('alerts.overdue.amount_cents', 1500)
                ->where('alerts.denied.count', 1)
                ->where('alerts.full_sessions.count', 1));
    }

    public function test_report_export_streams_the_period_payments_and_is_audited(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $member = $this->memberWithMembership($tenant);
        $invoice = $this->invoice($tenant, $member, [
            'number' => 'F-100',
            'amount_cents' => 4500,
            'status' => InvoiceStatus::Paid->value,
            'issue_date' => now()->toDateString(),
            'due_date' => now()->toDateString(),
        ]);
        $this->payment($tenant, $invoice, $member, 4500);

        $response = $this->actingAs($admin)
            ->get('http://demo.localhost/app/reports/export?period='.now()->format('Y-m'));

        $response->assertOk();
        $response->assertHeader('content-type', 'text/csv; charset=UTF-8');
        $response->assertDownload('informe-'.now()->format('Y-m').'.csv');

        $content = $response->streamedContent();
        $this->assertStringContainsString('Laura Sanchez', $content);
        $this->assertStringContainsString('F-100', $content);
        $this->assertStringContainsString('45.00', $content);
        $this->assertDatabaseHas('audit_logs', ['action' => 'reports.exported', 'tenant_id' => $tenant->id]);
    }

    public function test_previous_periods_do_not_include_current_data(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $member = $this->memberWithMembership($tenant);
        $invoice = $this->invoice($tenant, $member, [
            'number' => 'F-200',
            'amount_cents' => 9000,
            'status' => InvoiceStatus::Paid->value,
            'issue_date' => now()->toDateString(),
            'due_date' => now()->toDateString(),
        ]);
        $this->payment($tenant, $invoice, $member, 9000);

        $previous = now()->subMonth()->format('Y-m');

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/reports?period='.$previous)
            ->assertInertia(fn (Assert $page) => $page
                ->where('period.value', $previous)
                ->where('billingStats.collected_cents', 0)
                ->where('billingStats.invoiced_cents', 0));
    }

    public function test_reports_are_isolated_by_tenant(): void
    {
        $tenantA = $this->tenant();
        $tenantB = $this->tenant(['slug' => 'otro', 'domain' => 'otro.localhost']);
        $adminA = $this->user($tenantA, 'admin');
        $memberB = $this->memberWithMembership($tenantB, [
            'document_number' => '99999999Z',
            'email' => 'otro@demo.test',
        ]);
        $invoiceB = $this->invoice($tenantB, $memberB, [
            'number' => 'F-900',
            'amount_cents' => 7500,
            'status' => InvoiceStatus::Paid->value,
            'issue_date' => now()->toDateString(),
            'due_date' => now()->toDateString(),
        ]);
        $this->payment($tenantB, $invoiceB, $memberB, 7500);

        $this->actingAs($adminA)
            ->get('http://demo.localhost/app/reports')
            ->assertInertia(fn (Assert $page) => $page
                ->where('memberStats.new_members', 0)
                ->where('memberStats.active_members', 0)
                ->where('billingStats.collected_cents', 0)
                ->where('billingStats.invoiced_cents', 0)
                ->where('accessStats.entries', 0));
    }

    public function test_reports_export_in_pdf_and_excel_formats_with_date_filters(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $member = $this->member($tenant);
        $invoice = $this->invoice($tenant, $member, [
            'number' => 'REC-2026-00901',
            'amount_cents' => 12000,
            'status' => InvoiceStatus::Paid->value,
            'issue_date' => now()->toDateString(),
            'due_date' => now()->addDays(30)->toDateString(),
        ]);
        $this->payment($tenant, $invoice, $member, 12000);

        $from = now()->startOfMonth()->toDateString();
        $to = now()->toDateString();

        $pdfResponse = $this->actingAs($admin)
            ->get("http://demo.localhost/app/reports/export?type=income&format=pdf&from={$from}&to={$to}&download=1");

        $pdfResponse
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');
        $this->assertTrue(str_starts_with($pdfResponse->getContent(), '%PDF-'));

        $excelResponse = $this->actingAs($admin)
            ->get("http://demo.localhost/app/reports/export?type=income&format=excel&from={$from}&to={$to}");

        $excelResponse
            ->assertOk()
            ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        $this->assertStringContainsString('.xlsx', (string) $excelResponse->headers->get('content-disposition'));
        $this->assertTrue(str_starts_with($excelResponse->getContent(), 'PK'));

        $tmpXlsx = tempnam(sys_get_temp_dir(), 'test_xlsx_');
        file_put_contents($tmpXlsx, $excelResponse->getContent());
        $zip = new \ZipArchive();
        $this->assertTrue($zip->open($tmpXlsx) === true);
        $sheetXml = (string) $zip->getFromName('xl/worksheets/sheet1.xml');
        $zip->close();
        @unlink($tmpXlsx);

        $this->assertStringContainsString('<cols>', $sheetXml);
        $this->assertStringContainsString('customWidth="1"', $sheetXml);
        $this->assertStringContainsString('REPORTE DE INGRESOS CONSOLIDADOS', $sheetXml);
        $this->assertStringContainsString('REC-2026-00901', $sheetXml);

        foreach (['expenses', 'balance', 'pos_sales', 'debtors', 'members', 'attendance'] as $type) {
            $res = $this->actingAs($admin)
                ->get("http://demo.localhost/app/reports/export?type={$type}&format=pdf&from={$from}&to={$to}");
            $res->assertOk()->assertHeader('content-type', 'application/pdf');
        }
    }

    private function plan(array $attributes = []): Plan
    {
        return Plan::create(array_merge([
            'name' => 'Pro',
            'slug' => 'pro',
            'price_cents' => 9900,
            'max_users' => 10,
            'max_members' => 100,
            'modules' => ['members', 'payments', 'classes', 'access', 'reports'],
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
            'modules' => ['members', 'payments', 'classes', 'access', 'reports'],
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
            'starts_on' => now()->startOfMonth()->toDateString(),
            'ends_on' => now()->addDays(3)->toDateString(),
            'status' => 'active',
            'price_cents' => 4500,
        ]);

        return $member;
    }

    private function invoice(Tenant $tenant, Member $member, array $attributes = []): Invoice
    {
        return Invoice::create(array_merge([
            'tenant_id' => $tenant->id,
            'member_id' => $member->id,
            'number' => 'F-'.fake()->unique()->numerify('####'),
            'concept' => 'Cuota mensual',
            'amount_cents' => 4500,
            'issue_date' => now()->toDateString(),
            'due_date' => now()->addDays(5)->toDateString(),
            'status' => InvoiceStatus::Pending->value,
        ], $attributes));
    }

    private function payment(Tenant $tenant, Invoice $invoice, Member $member, int $cents): Payment
    {
        return Payment::create([
            'tenant_id' => $tenant->id,
            'invoice_id' => $invoice->id,
            'member_id' => $member->id,
            'amount_cents' => $cents,
            'method' => PaymentMethod::Cash->value,
            'paid_at' => now(),
        ]);
    }

    private function gymClass(Tenant $tenant, array $attributes = []): GymClass
    {
        return GymClass::create(array_merge([
            'tenant_id' => $tenant->id,
            'name' => 'Spinning',
            'description' => 'Ciclismo indoor',
            'duration_minutes' => 60,
            'capacity' => 2,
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
            'capacity' => 2,
            'status' => ClassSessionStatus::Scheduled->value,
        ], $attributes));
    }

    private function booking(Tenant $tenant, ClassSession $session, Member $member, string $status): ClassBooking
    {
        return ClassBooking::create([
            'tenant_id' => $tenant->id,
            'class_session_id' => $session->id,
            'member_id' => $member->id,
            'status' => $status,
            'booked_at' => now(),
        ]);
    }

    private function access(Tenant $tenant, Member $member, array $attributes = []): AccessLog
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
}
