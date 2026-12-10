<?php

namespace App\Models;

use App\Enums\DocumentType;
use App\Enums\MemberStatus;
use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class Member extends Authenticatable
{
    use BelongsToTenant, HasFactory, HasUuids, Notifiable, SoftDeletes;

    protected $fillable = [
        'tenant_id',
        'first_name',
        'last_name',
        'document_type',
        'document_number',
        'access_code',
        'email',
        'phone',
        'birthdate',
        'gender',
        'address',
        'emergency_contact_name',
        'emergency_contact_phone',
        'notes',
        'status',
        'joined_at',
    ];

    protected $hidden = [
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'birthdate' => 'date',
            'joined_at' => 'date',
            'status' => MemberStatus::class,
            'document_type' => DocumentType::class,
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Member $member): void {
            if (filled($member->access_code)) {
                return;
            }

            $tenantId = $member->tenant_id ?? \App\Support\TenantContext::id();

            if ($tenantId) {
                $member->access_code = static::nextAccessCode($tenantId);
            }
        });
    }

    public static function nextAccessCode(string $tenantId): string
    {
        $max = static::withoutGlobalScopes()
            ->withTrashed()
            ->where('tenant_id', $tenantId)
            ->whereNotNull('access_code')
            ->pluck('access_code')
            ->map(fn (string $code) => ctype_digit($code) ? (int) $code : 0)
            ->max() ?? 0;

        return str_pad((string) ($max + 1), 3, '0', STR_PAD_LEFT);
    }

    public function memberships(): HasMany
    {
        return $this->hasMany(Membership::class);
    }

    public function activeMemberships(): HasMany
    {
        return $this->memberships()
            ->where('status', '!=', 'cancelled')
            ->whereDate('ends_on', '>=', now()->toDateString())
            ->orderByDesc('ends_on');
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    public function accessLogs(): HasMany
    {
        return $this->hasMany(AccessLog::class);
    }

    public function announcementReads(): HasMany
    {
        return $this->hasMany(AnnouncementRead::class);
    }

    public function currentMembership(): ?Membership
    {
        return $this->activeMemberships()->first();
    }

    public function fullName(): string
    {
        return trim("{$this->first_name} {$this->last_name}");
    }

    public function isActive(): bool
    {
        return $this->status === MemberStatus::Active;
    }
}
