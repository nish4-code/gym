<?php

namespace App\Models;

use App\Enums\CashMovementType;
use App\Enums\CashSessionStatus;
use App\Models\Concerns\BelongsToTenant;
use App\Support\AuditLogger;
use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CashSession extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected $fillable = [
        'tenant_id',
        'status',
        'opened_at',
        'closed_at',
        'opening_cents',
        'counted_cents',
        'expected_cents',
        'difference_cents',
        'notes',
        'opened_by',
        'closed_by',
    ];

    protected function casts(): array
    {
        return [
            'status' => CashSessionStatus::class,
            'opened_at' => 'datetime',
            'closed_at' => 'datetime',
            'opening_cents' => 'integer',
            'counted_cents' => 'integer',
            'expected_cents' => 'integer',
            'difference_cents' => 'integer',
        ];
    }

    public function movements(): HasMany
    {
        return $this->hasMany(CashMovement::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function openedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'opened_by');
    }

    public function closedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'closed_by');
    }

    public function isOpen(): bool
    {
        return $this->status === CashSessionStatus::Open;
    }

    public function incomeCents(): int
    {
        return (int) $this->movements()->where('type', CashMovementType::Income->value)->sum('amount_cents');
    }

    public function expenseCents(): int
    {
        return (int) $this->movements()->where('type', CashMovementType::Expense->value)->sum('amount_cents');
    }

    public function expectedCents(): int
    {
        return $this->opening_cents + $this->incomeCents() - $this->expenseCents();
    }

    public static function openOrCurrent(?User $user = null): self
    {
        $session = self::where('status', CashSessionStatus::Open->value)
            ->latest('opened_at')
            ->first();

        if ($session) {
            return $session;
        }

        $session = self::create([
            'opened_by' => $user?->id,
            'opened_at' => now(),
            'opening_cents' => 0,
            'status' => CashSessionStatus::Open->value,
            'notes' => 'Apertura automática al registrar movimiento en efectivo',
        ]);

        AuditLogger::log('cash_session.auto_opened', $session, [
            'opening_cents' => 0,
        ], TenantContext::get());

        return $session;
    }
}
