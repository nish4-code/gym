<?php

namespace App\Models;

use App\Enums\MembershipStatus;
use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Membership extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected $fillable = [
        'tenant_id',
        'member_id',
        'membership_plan_id',
        'parent_membership_id',
        'starts_on',
        'ends_on',
        'status',
        'price_cents',
        'notes',
        'cancelled_at',
    ];

    protected function casts(): array
    {
        return [
            'starts_on' => 'date',
            'ends_on' => 'date',
            'status' => MembershipStatus::class,
            'price_cents' => 'integer',
            'cancelled_at' => 'datetime',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(MembershipPlan::class, 'membership_plan_id');
    }

    public function parentMembership(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_membership_id');
    }

    public function companionMemberships(): HasMany
    {
        return $this->hasMany(self::class, 'parent_membership_id');
    }

    public function effectiveStatus(): MembershipStatus
    {
        if ($this->status === MembershipStatus::Cancelled) {
            return MembershipStatus::Cancelled;
        }

        if ($this->ends_on->isBefore(now()->startOfDay())) {
            return MembershipStatus::Expired;
        }

        return MembershipStatus::Active;
    }

    public function isCurrent(): bool
    {
        return $this->effectiveStatus() === MembershipStatus::Active;
    }

    public function daysLeft(): int
    {
        if (! $this->isCurrent()) {
            return 0;
        }

        return max(0, now()->startOfDay()->diffInDays($this->ends_on->startOfDay()));
    }
}
