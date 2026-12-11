<?php

namespace Tests\Feature;

use App\Models\Invoice;
use App\Models\Member;
use App\Models\Plan;
use App\Models\PosSale;
use App\Models\PosSaleItem;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TenantReceiptsTest extends TestCase
{
    use RefreshDatabase;

    private ?Plan $defaultPlan = null;

    public function test_backend_generates_invoice_and_pos_receipt_pdfs_in_ticket_and_a4_formats(): void
    {
        $tenant = $this->tenant();
        $reception = $this->user($tenant, 'reception');
        $member = Member::create([
            'tenant_id' => $tenant->id,
            'first_name' => 'Clinio',
            'last_name' => 'Rayme',
            'document_type' => 'dni',
            'document_number' => '74446977',
            'phone' => '999888777',
            'status' => 'active',
            'joined_at' => now()->toDateString(),
        ]);

        $invoice = Invoice::create([
            'tenant_id' => $tenant->id,
            'member_id' => $member->id,
            'number' => 'REC-2026-00050',
            'concept' => 'Membresia Mensual',
            'amount_cents' => 10000,
            'issue_date' => now()->toDateString(),
            'due_date' => now()->addDays(30)->toDateString(),
            'status' => 'pending',
        ]);

        $invoiceTicket = $this->actingAs($reception)
            ->get("http://demo.localhost/app/receipts/invoice/{$invoice->id}?format=ticket");

        $invoiceTicket
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');
        $this->assertTrue(str_starts_with($invoiceTicket->getContent(), '%PDF-'));

        $invoiceA4 = $this->actingAs($reception)
            ->get("http://demo.localhost/app/receipts/invoice/{$invoice->id}?format=a4&download=1");

        $invoiceA4
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');
        $this->assertStringContainsString('attachment', (string) $invoiceA4->headers->get('content-disposition'));
        $this->assertTrue(str_starts_with($invoiceA4->getContent(), '%PDF-'));

        $sale = PosSale::create([
            'tenant_id' => $tenant->id,
            'member_id' => $member->id,
            'user_id' => $reception->id,
            'number' => 'VTA-2026-00010',
            'total_cents' => 1500,
            'payment_method' => 'yape',
            'sold_at' => now(),
        ]);

        PosSaleItem::create([
            'tenant_id' => $tenant->id,
            'pos_sale_id' => $sale->id,
            'product_name' => 'Batido de proteina',
            'quantity' => 1,
            'unit_price_cents' => 1500,
            'subtotal_cents' => 1500,
        ]);

        $posTicket = $this->actingAs($reception)
            ->get("http://demo.localhost/app/receipts/pos/{$sale->id}?format=ticket");

        $posTicket
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');
        $this->assertTrue(str_starts_with($posTicket->getContent(), '%PDF-'));

        $posA4 = $this->actingAs($reception)
            ->get("http://demo.localhost/app/receipts/pos/{$sale->id}?format=a4");

        $posA4
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');
        $this->assertTrue(str_starts_with($posA4->getContent(), '%PDF-'));

        $linksResponse = $this->actingAs($reception)
            ->getJson("http://demo.localhost/app/receipts/pos/{$sale->id}/links")
            ->assertOk()
            ->assertJsonStructure(['ticket', 'a4']);

        $signedTicketUrl = $linksResponse->json('ticket');
        auth()->logout();

        $publicPdf = $this->get($signedTicketUrl);
        $publicPdf
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');
        $this->assertTrue(str_starts_with($publicPdf->getContent(), '%PDF-'));

        $this->get("http://demo.localhost/boleta/pos/{$sale->id}?format=ticket")
            ->assertForbidden();
    }

    public function test_receipts_are_isolated_by_tenant(): void
    {
        $tenantA = $this->tenant(['slug' => 'alpha', 'domain' => 'alpha.localhost']);
        $tenantB = $this->tenant(['slug' => 'beta', 'domain' => 'beta.localhost']);

        $adminA = $this->user($tenantA, 'admin', ['email' => 'admin@alpha.test']);

        $saleB = PosSale::create([
            'tenant_id' => $tenantB->id,
            'number' => 'VTA-2026-00099',
            'total_cents' => 500,
            'payment_method' => 'cash',
            'sold_at' => now(),
        ]);

        $this->actingAs($adminA)
            ->get("http://alpha.localhost/app/receipts/pos/{$saleB->id}?format=ticket")
            ->assertNotFound();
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
