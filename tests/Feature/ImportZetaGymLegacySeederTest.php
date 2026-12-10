<?php

namespace Tests\Feature;

use App\Enums\InvoiceStatus;
use App\Enums\MemberStatus;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Membership;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Tenant;
use Database\Seeders\ImportZetaGymLegacySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ImportZetaGymLegacySeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_imports_all_legacy_records_additively_and_idempotently_into_zeta_gym(): void
    {
        $plan = Plan::create([
            'name' => 'Enterprise Zeta',
            'slug' => 'enterprise-zeta',
            'price_cents' => 19900,
            'max_members' => 5000,
            'modules' => ['members', 'payments', 'access'],
            'active' => true,
        ]);

        $otherTenant = Tenant::create([
            'slug' => 'demo-gym',
            'name' => 'Demo Gym',
            'plan_id' => $plan->id,
            'status' => 'active',
            'modules' => ['members', 'payments', 'access'],
        ]);

        $zetaTenant = Tenant::create([
            'slug' => 'zeta-gym',
            'name' => 'Zeta Gym',
            'plan_id' => $plan->id,
            'status' => 'active',
            'modules' => ['members', 'payments', 'access'],
        ]);

        $otherMember = Member::withoutGlobalScopes()->create([
            'tenant_id' => $otherTenant->id,
            'first_name' => 'Carlos',
            'last_name' => 'Externo',
            'document_type' => 'dni',
            'document_number' => '70000001',
            'access_code' => '001',
            'status' => MemberStatus::Active->value,
            'joined_at' => now()->toDateString(),
        ]);

        $preExistingZetaMember = Member::withoutGlobalScopes()->create([
            'tenant_id' => $zetaTenant->id,
            'first_name' => 'Socio',
            'last_name' => 'Existente',
            'document_type' => 'dni',
            'document_number' => '70000002',
            'access_code' => '633',
            'status' => MemberStatus::Active->value,
            'joined_at' => now()->toDateString(),
            'notes' => 'Registro previo intacto',
        ]);

        $this->seed(ImportZetaGymLegacySeeder::class);

        $this->assertDatabaseHas('members', [
            'id' => $otherMember->id,
            'tenant_id' => $otherTenant->id,
        ]);

        $this->assertDatabaseHas('members', [
            'id' => $preExistingZetaMember->id,
            'tenant_id' => $zetaTenant->id,
            'access_code' => '633',
            'notes' => 'Registro previo intacto',
        ]);

        $this->assertSame(
            1747,
            Member::withoutGlobalScopes()->where('tenant_id', $zetaTenant->id)->count(),
        );
        $this->assertSame(
            1746,
            Membership::withoutGlobalScopes()->where('tenant_id', $zetaTenant->id)->count(),
        );
        $this->assertSame(
            1746,
            Invoice::withoutGlobalScopes()->where('tenant_id', $zetaTenant->id)->count(),
        );
        $this->assertSame(
            13,
            MembershipPlan::withoutGlobalScopes()->where('tenant_id', $zetaTenant->id)->count(),
        );

        $estefany = Member::withoutGlobalScopes()
            ->where('tenant_id', $zetaTenant->id)
            ->where('document_number', 'ZETA-0003')
            ->firstOrFail();

        $this->assertSame('633-2', $estefany->access_code);
        $this->assertSame(MemberStatus::Active, $estefany->status);
        $this->assertStringContainsString('Debe S/ 49.00', (string) $estefany->notes);
        $this->assertStringContainsString('Código anterior duplicado: 633', (string) $estefany->notes);

        $estefanyInvoice = Invoice::withoutGlobalScopes()
            ->where('tenant_id', $zetaTenant->id)
            ->where('member_id', $estefany->id)
            ->firstOrFail();

        $this->assertSame(9900, $estefanyInvoice->amount_cents);
        $this->assertSame(InvoiceStatus::Pending, $estefanyInvoice->status);
        $this->assertSame(4900, $estefanyInvoice->balanceCents());

        $jesus = Member::withoutGlobalScopes()
            ->where('tenant_id', $zetaTenant->id)
            ->where('document_number', 'ZETA-0004')
            ->firstOrFail();

        $this->assertSame('1011', $jesus->access_code);
        $jesusInvoice = Invoice::withoutGlobalScopes()
            ->where('tenant_id', $zetaTenant->id)
            ->where('member_id', $jesus->id)
            ->firstOrFail();

        $this->assertSame(InvoiceStatus::Paid, $jesusInvoice->status);
        $this->assertSame(0, $jesusInvoice->balanceCents());

        $isacc = Member::withoutGlobalScopes()
            ->where('tenant_id', $zetaTenant->id)
            ->where('document_number', 'ZETA-0732')
            ->firstOrFail();

        $alexandra = Member::withoutGlobalScopes()
            ->where('tenant_id', $zetaTenant->id)
            ->where('document_number', 'ZETA-0168')
            ->firstOrFail();

        $this->assertSame('1616', $isacc->access_code);
        $this->assertSame('1616-2', $alexandra->access_code);

        $paymentsBeforeRerun = Payment::withoutGlobalScopes()->where('tenant_id', $zetaTenant->id)->count();

        $this->seed(ImportZetaGymLegacySeeder::class);

        $this->assertSame(
            1747,
            Member::withoutGlobalScopes()->where('tenant_id', $zetaTenant->id)->count(),
        );
        $this->assertSame(
            1746,
            Invoice::withoutGlobalScopes()->where('tenant_id', $zetaTenant->id)->count(),
        );
        $this->assertSame(
            $paymentsBeforeRerun,
            Payment::withoutGlobalScopes()->where('tenant_id', $zetaTenant->id)->count(),
        );
    }
}
