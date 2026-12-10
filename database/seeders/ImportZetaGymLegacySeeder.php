<?php

namespace Database\Seeders;

use App\Enums\DocumentType;
use App\Enums\InvoiceStatus;
use App\Enums\MembershipStatus;
use App\Enums\MemberStatus;
use App\Enums\PaymentMethod;
use App\Models\Member;
use App\Models\MembershipPlan;
use App\Models\Tenant;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class ImportZetaGymLegacySeeder extends Seeder
{
    public function run(): void
    {
        $slug = (string) env('LEGACY_IMPORT_TENANT_SLUG', 'zeta-gym');

        $tenant = Tenant::query()->where('slug', $slug)->first();

        if (! $tenant) {
            throw new RuntimeException("Tenant '{$slug}' no encontrado. Créalo primero antes de ejecutar esta migración.");
        }

        $dataPath = database_path('seeders/data/zeta_gym_legacy.json');

        if (! is_file($dataPath)) {
            throw new RuntimeException("Archivo de datos no encontrado en {$dataPath}.");
        }

        $rows = json_decode((string) file_get_contents($dataPath), true, 512, JSON_THROW_ON_ERROR);

        if (! is_array($rows) || count($rows) === 0) {
            throw new RuntimeException('El archivo de migración no contiene registros válidos.');
        }

        $plansByKey = $this->ensurePlans($tenant, $rows);

        $existingDocuments = Member::withoutGlobalScopes()
            ->withTrashed()
            ->where('tenant_id', $tenant->id)
            ->pluck('document_number')
            ->flip()
            ->all();

        $usedCodes = Member::withoutGlobalScopes()
            ->withTrashed()
            ->where('tenant_id', $tenant->id)
            ->whereNotNull('access_code')
            ->pluck('access_code')
            ->flip()
            ->all();

        $existingInvoiceNumbers = DB::table('invoices')
            ->where('tenant_id', $tenant->id)
            ->pluck('number')
            ->flip()
            ->all();

        usort($rows, function (array $a, array $b): int {
            if ($a['is_active'] !== $b['is_active']) {
                return $a['is_active'] ? -1 : 1;
            }

            return $a['row'] <=> $b['row'];
        });

        $today = Carbon::today();
        $now = Carbon::now();
        $inserted = 0;
        $skipped = 0;
        $debtCount = 0;

        foreach (array_chunk($rows, 250) as $chunk) {
            $memberBatch = [];
            $membershipBatch = [];
            $invoiceBatch = [];
            $paymentBatch = [];

            foreach ($chunk as $row) {
                $documentNumber = sprintf('ZETA-%04d', (int) $row['row']);

                if (isset($existingDocuments[$documentNumber])) {
                    $skipped++;
                    continue;
                }

                $legacyCode = trim((string) $row['legacy_code']);
                $assignedCode = $this->resolveUniqueCode($legacyCode, $usedCodes);
                $usedCodes[$assignedCode] = true;
                $existingDocuments[$documentNumber] = true;

                $planKey = $this->planKey((string) $row['plan_name'], (int) $row['plan_price_cents']);
                $plan = $plansByKey[$planKey];
                $durationDays = (int) $plan->duration_days;
                $planPriceCents = (int) $row['plan_price_cents'];

                $isActive = (bool) $row['is_active'];
                $invalidDateNote = null;

                if ($isActive) {
                    $daysLeft = max(0, (int) $row['days_left']);
                    $endsOn = $today->copy()->addDays($daysLeft);
                    $startsOn = $endsOn->copy()->subDays($durationDays);
                    $membershipStatus = MembershipStatus::Active->value;
                    $memberStatus = MemberStatus::Active->value;
                } else {
                    if (! empty($row['expired_on'])) {
                        $endsOn = Carbon::parse((string) $row['expired_on']);
                    } else {
                        $endsOn = Carbon::create(2024, 1, 1);
                        $invalidDateNote = 'Fecha anterior inválida: '.($row['raw_expired_date'] ?? 'desconocida');
                    }
                    $startsOn = $endsOn->copy()->subDays($durationDays);
                    $membershipStatus = MembershipStatus::Expired->value;
                    $memberStatus = MemberStatus::Inactive->value;
                }

                $paymentType = (string) $row['payment_type'];
                $paymentAmountCents = max(0, (int) $row['payment_amount_cents']);

                $noteParts = [];

                if ($paymentType === 'debe') {
                    $debtCount++;
                    $owedCents = $paymentAmountCents;
                    $invoiceAmountCents = max($planPriceCents, $owedCents);
                    $paidCents = max(0, $invoiceAmountCents - $owedCents);
                    $invoiceStatus = $isActive ? InvoiceStatus::Pending->value : InvoiceStatus::Overdue->value;
                    $paidAt = null;
                    $noteParts[] = sprintf('Debe S/ %s', number_format($owedCents / 100, 2, '.', ''));
                    if ($paidCents > 0) {
                        $noteParts[] = sprintf('Abono S/ %s', number_format($paidCents / 100, 2, '.', ''));
                    }
                    $invoiceNotes = sprintf(
                        'Migración sistema anterior | Debe S/ %s | Plan: %s',
                        number_format($owedCents / 100, 2, '.', ''),
                        $row['plan_name'],
                    );
                } else {
                    $paidCents = $paymentAmountCents;
                    $invoiceAmountCents = max($planPriceCents, $paidCents);
                    $invoiceStatus = InvoiceStatus::Paid->value;
                    $paidAt = $startsOn->copy()->setTime(9, 0)->toDateTimeString();
                    $noteParts[] = sprintf('Pagado S/ %s', number_format($paidCents / 100, 2, '.', ''));
                    $invoiceNotes = sprintf(
                        'Migración sistema anterior | Pagado S/ %s | Plan: %s',
                        number_format($paidCents / 100, 2, '.', ''),
                        $row['plan_name'],
                    );
                }

                $noteParts[] = sprintf(
                    'Plan: %s (S/ %s)',
                    $row['plan_name'],
                    number_format($planPriceCents / 100, 2, '.', ''),
                );

                if ($assignedCode !== $legacyCode) {
                    $noteParts[] = "Código anterior duplicado: {$legacyCode}";
                }

                if ($invalidDateNote !== null) {
                    $noteParts[] = $invalidDateNote;
                }

                $memberNotes = implode(' | ', $noteParts);

                $memberId = (string) Str::uuid();
                $membershipId = (string) Str::uuid();
                $invoiceId = (string) Str::uuid();

                $invoiceNumber = sprintf('MIG-ZETA-%04d', (int) $row['row']);
                while (isset($existingInvoiceNumbers[$invoiceNumber])) {
                    $invoiceNumber .= '-R';
                }
                $existingInvoiceNumbers[$invoiceNumber] = true;

                $memberBatch[] = [
                    'id' => $memberId,
                    'tenant_id' => $tenant->id,
                    'first_name' => (string) $row['first_name'],
                    'last_name' => (string) $row['last_name'],
                    'document_type' => DocumentType::Other->value,
                    'document_number' => $documentNumber,
                    'access_code' => $assignedCode,
                    'email' => null,
                    'phone' => $row['phone'] ?: null,
                    'birthdate' => null,
                    'gender' => null,
                    'address' => null,
                    'emergency_contact_name' => null,
                    'emergency_contact_phone' => null,
                    'notes' => $memberNotes,
                    'status' => $memberStatus,
                    'joined_at' => $startsOn->toDateString(),
                    'created_at' => $now->toDateTimeString(),
                    'updated_at' => $now->toDateTimeString(),
                    'deleted_at' => null,
                ];

                $membershipBatch[] = [
                    'id' => $membershipId,
                    'tenant_id' => $tenant->id,
                    'member_id' => $memberId,
                    'membership_plan_id' => $plan->id,
                    'parent_membership_id' => null,
                    'starts_on' => $startsOn->toDateString(),
                    'ends_on' => $endsOn->toDateString(),
                    'status' => $membershipStatus,
                    'price_cents' => $invoiceAmountCents,
                    'notes' => $memberNotes,
                    'cancelled_at' => null,
                    'created_at' => $now->toDateTimeString(),
                    'updated_at' => $now->toDateTimeString(),
                ];

                $invoiceBatch[] = [
                    'id' => $invoiceId,
                    'tenant_id' => $tenant->id,
                    'member_id' => $memberId,
                    'membership_id' => $membershipId,
                    'number' => $invoiceNumber,
                    'concept' => "Membresía {$plan->name}",
                    'amount_cents' => $invoiceAmountCents,
                    'issue_date' => $startsOn->toDateString(),
                    'due_date' => $endsOn->toDateString(),
                    'status' => $invoiceStatus,
                    'notes' => $invoiceNotes,
                    'reminder_sent_at' => null,
                    'paid_at' => $paidAt,
                    'cancelled_at' => null,
                    'created_at' => $now->toDateTimeString(),
                    'updated_at' => $now->toDateTimeString(),
                ];

                if ($paidCents > 0) {
                    $paymentBatch[] = [
                        'id' => (string) Str::uuid(),
                        'tenant_id' => $tenant->id,
                        'invoice_id' => $invoiceId,
                        'member_id' => $memberId,
                        'cash_session_id' => null,
                        'amount_cents' => $paidCents,
                        'method' => PaymentMethod::Cash->value,
                        'reference' => $invoiceNumber,
                        'notes' => $paymentType === 'debe'
                            ? 'Abono parcial migrado del sistema anterior'
                            : 'Pago migrado del sistema anterior',
                        'paid_at' => $startsOn->copy()->setTime(9, 0)->toDateTimeString(),
                        'user_id' => null,
                        'created_at' => $now->toDateTimeString(),
                        'updated_at' => $now->toDateTimeString(),
                    ];
                }

                $inserted++;
            }

            if (count($memberBatch) === 0) {
                continue;
            }

            DB::transaction(function () use ($memberBatch, $membershipBatch, $invoiceBatch, $paymentBatch): void {
                DB::table('members')->insert($memberBatch);
                DB::table('memberships')->insert($membershipBatch);
                DB::table('invoices')->insert($invoiceBatch);

                if (count($paymentBatch) > 0) {
                    DB::table('payments')->insert($paymentBatch);
                }
            });
        }

        if ($this->command) {
            $this->command->info(sprintf(
                'Migración %s completada: %d agregados, %d omitidos (ya existían), %d con saldo pendiente.',
                $slug,
                $inserted,
                $skipped,
                $debtCount,
            ));
        }
    }

    private function ensurePlans(Tenant $tenant, array $rows): array
    {
        $catalog = $this->planDefinitions();
        $plansByKey = [];

        foreach ($rows as $row) {
            $name = (string) $row['plan_name'];
            $priceCents = (int) $row['plan_price_cents'];
            $key = $this->planKey($name, $priceCents);

            if (isset($plansByKey[$key])) {
                continue;
            }

            $meta = $catalog[mb_strtolower($name)] ?? [
                'duration_days' => $this->inferDurationDays($name),
                'included_members' => 1,
            ];

            $existing = MembershipPlan::withoutGlobalScopes()
                ->withTrashed()
                ->where('tenant_id', $tenant->id)
                ->where('name', $name)
                ->first();

            if ($existing) {
                $plansByKey[$key] = $existing;
                continue;
            }

            $plansByKey[$key] = MembershipPlan::withoutGlobalScopes()->create([
                'tenant_id' => $tenant->id,
                'name' => $name,
                'description' => 'Plan migrado del sistema anterior.',
                'price_cents' => $priceCents,
                'duration_days' => $meta['duration_days'],
                'included_members' => $meta['included_members'],
                'is_active' => true,
            ]);
        }

        return $plansByKey;
    }

    private function planDefinitions(): array
    {
        return [
            'semanal' => ['duration_days' => 7, 'included_members' => 1],
            'promocion solo maquinas' => ['duration_days' => 30, 'included_members' => 1],
            'promo x2 personas' => ['duration_days' => 30, 'included_members' => 2],
            'modalidad general cliente exclusivo' => ['duration_days' => 30, 'included_members' => 1],
            'modalidad semi personalizado' => ['duration_days' => 30, 'included_members' => 1],
            'prmo x2 meses' => ['duration_days' => 60, 'included_members' => 1],
            'menbrecia x2 meses promonion' => ['duration_days' => 60, 'included_members' => 1],
            'promocion por 2meses alumnos vip' => ['duration_days' => 60, 'included_members' => 1],
            'promocion x2meses' => ['duration_days' => 60, 'included_members' => 1],
            'x3 meses promo' => ['duration_days' => 90, 'included_members' => 1],
            'modalidad general promocional x3 meses' => ['duration_days' => 90, 'included_members' => 1],
            'plan por 3 meses' => ['duration_days' => 90, 'included_members' => 1],
            'plan por 6 meses' => ['duration_days' => 180, 'included_members' => 1],
        ];
    }

    private function inferDurationDays(string $name): int
    {
        $lower = mb_strtolower($name);

        if (str_contains($lower, '6 meses') || str_contains($lower, '6meses')) {
            return 180;
        }

        if (str_contains($lower, '3 meses') || str_contains($lower, '3meses')) {
            return 90;
        }

        if (str_contains($lower, '2 meses') || str_contains($lower, '2meses')) {
            return 60;
        }

        if (str_contains($lower, 'seman')) {
            return 7;
        }

        return 30;
    }

    private function planKey(string $name, int $priceCents): string
    {
        return mb_strtolower(trim($name)).'|'.$priceCents;
    }

    private function resolveUniqueCode(string $baseCode, array $usedCodes): string
    {
        $candidate = $baseCode !== '' ? $baseCode : '001';

        if (! isset($usedCodes[$candidate])) {
            return $candidate;
        }

        $suffix = 2;

        while (isset($usedCodes["{$candidate}-{$suffix}"])) {
            $suffix++;
        }

        return "{$candidate}-{$suffix}";
    }
}
