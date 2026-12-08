<?php

namespace App\Support;

use App\Enums\InvoiceStatus;
use App\Models\Invoice;
use App\Models\Membership;

class InvoiceIssuer
{
    public static function forMembership(Membership $membership): Invoice
    {
        $membership->loadMissing(['member', 'plan']);

        $existing = Invoice::withoutGlobalScopes()
            ->where('tenant_id', $membership->tenant_id)
            ->where('membership_id', $membership->id)
            ->first();

        if ($existing) {
            return $existing;
        }

        $invoice = Invoice::create([
            'tenant_id' => $membership->tenant_id,
            'member_id' => $membership->member_id,
            'membership_id' => $membership->id,
            'number' => self::nextNumber($membership->tenant_id),
            'concept' => 'Membresia '.($membership->plan?->name ?? 'gimnasio'),
            'amount_cents' => $membership->price_cents,
            'issue_date' => $membership->starts_on->toDateString(),
            'due_date' => $membership->starts_on->toDateString(),
            'status' => InvoiceStatus::Pending->value,
        ]);

        if (TenantContext::id() === $invoice->tenant_id) {
            AuditLogger::log('invoice.created', $invoice, [
                'member_id' => $invoice->member_id,
                'membership_id' => $invoice->membership_id,
                'amount_cents' => $invoice->amount_cents,
            ]);
        }

        return $invoice;
    }

    public static function nextNumber(string $tenantId): string
    {
        $last = Invoice::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->pluck('number')
            ->map(fn (string $number) => (int) substr($number, strrpos($number, '-') + 1))
            ->max() ?? 0;

        return 'REC-'.now()->format('Y').'-'.str_pad((string) ($last + 1), 5, '0', STR_PAD_LEFT);
    }
}
