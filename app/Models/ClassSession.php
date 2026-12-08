<?php

namespace App\Models;

use App\Enums\BookingStatus;
use App\Enums\ClassSessionStatus;
use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ClassSession extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected $fillable = [
        'tenant_id',
        'gym_class_id',
        'trainer_id',
        'room',
        'starts_at',
        'ends_at',
        'capacity',
        'status',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'capacity' => 'integer',
            'status' => ClassSessionStatus::class,
        ];
    }

    public function gymClass(): BelongsTo
    {
        return $this->belongsTo(GymClass::class);
    }

    public function trainer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'trainer_id');
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(ClassBooking::class);
    }

    public function activeBookings(): HasMany
    {
        return $this->bookings()->whereIn('status', [
            BookingStatus::Booked->value,
            BookingStatus::Attended->value,
        ]);
    }

    public function scopeUpcoming(Builder $query): Builder
    {
        return $query->where('starts_at', '>=', now()->startOfDay());
    }

    public function scopeBetween(Builder $query, string $from, string $to): Builder
    {
        return $query->whereBetween('starts_at', [$from.' 00:00:00', $to.' 23:59:59']);
    }

    public function bookedCount(): int
    {
        if (array_key_exists('active_bookings_count', $this->attributes)) {
            return (int) $this->attributes['active_bookings_count'];
        }

        return $this->activeBookings()->count();
    }

    public function spotsLeft(): int
    {
        return max(0, $this->capacity - $this->bookedCount());
    }

    public function occupancyPercent(): int
    {
        if ($this->capacity === 0) {
            return 0;
        }

        return min(100, (int) round(($this->bookedCount() / $this->capacity) * 100));
    }

    public function isFull(): bool
    {
        return $this->spotsLeft() === 0;
    }

    public function isScheduled(): bool
    {
        return $this->status === ClassSessionStatus::Scheduled;
    }
}
