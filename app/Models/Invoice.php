<?php

namespace App\Models;

use App\Enums\InvoiceStatus;
use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Invoice extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected $fillable = [
        'tenant_id',
        'member_id',
        'membership_id',
        'number',
        'concept',
        'amount_cents',
        'issue_date',
        'due_date',
        'status',
        'notes',
        'reminder_sent_at',
        'paid_at',
        'cancelled_at',
    ];

    protected function casts(): array
    {
        return [
            'amount_cents' => 'integer',
            'issue_date' => 'date',
            'due_date' => 'date',
            'status' => InvoiceStatus::class,
            'reminder_sent_at' => 'datetime',
            'paid_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function membership(): BelongsTo
    {
        return $this->belongsTo(Membership::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function cashMovements(): HasMany
    {
        return $this->hasMany(CashMovement::class);
    }

    public function effectiveStatus(): InvoiceStatus
    {
        if (in_array($this->status, [InvoiceStatus::Paid, InvoiceStatus::Cancelled], true)) {
            return $this->status;
        }

        if ($this->due_date->isBefore(now()->startOfDay())) {
            return InvoiceStatus::Overdue;
        }

        return InvoiceStatus::Pending;
    }

    public function isPayable(): bool
    {
        return $this->effectiveStatus()->isPayable();
    }

    public function paidCents(): int
    {
        return (int) $this->payments()->sum('amount_cents');
    }

    public function balanceCents(): int
    {
        return max(0, $this->amount_cents - $this->paidCents());
    }
}
