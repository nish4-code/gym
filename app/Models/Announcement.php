<?php

namespace App\Models;

use App\Enums\AnnouncementAudience;
use App\Enums\AnnouncementStatus;
use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Announcement extends Model
{
    use BelongsToTenant, HasFactory, HasUuids, SoftDeletes;

    protected $fillable = [
        'tenant_id',
        'author_id',
        'title',
        'body',
        'audience',
        'status',
        'pinned',
        'published_at',
        'expires_at',
        'recipients_count',
        'last_notified_at',
    ];

    protected function casts(): array
    {
        return [
            'audience' => AnnouncementAudience::class,
            'status' => AnnouncementStatus::class,
            'pinned' => 'boolean',
            'published_at' => 'datetime',
            'expires_at' => 'datetime',
            'last_notified_at' => 'datetime',
            'recipients_count' => 'integer',
        ];
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    public function reads(): HasMany
    {
        return $this->hasMany(AnnouncementRead::class);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query
            ->where('status', AnnouncementStatus::Published->value)
            ->whereNotNull('published_at')
            ->where('published_at', '<=', now())
            ->where(function (Builder $query) {
                $query->whereNull('expires_at')->orWhere('expires_at', '>', now());
            });
    }

    public function scopeForStaff(Builder $query): Builder
    {
        return $query->whereIn('audience', [
            AnnouncementAudience::All->value,
            AnnouncementAudience::Staff->value,
        ]);
    }

    public function scopeForMembers(Builder $query): Builder
    {
        return $query->whereIn('audience', [
            AnnouncementAudience::All->value,
            AnnouncementAudience::Members->value,
        ]);
    }

    public function isPublished(): bool
    {
        return $this->status === AnnouncementStatus::Published;
    }

    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isPast();
    }

    public function isVisibleToStaff(): bool
    {
        return in_array($this->audience, [AnnouncementAudience::All, AnnouncementAudience::Staff], true);
    }

    public function isVisibleToMembers(): bool
    {
        return in_array($this->audience, [AnnouncementAudience::All, AnnouncementAudience::Members], true);
    }

    public function reachesStaff(): bool
    {
        return in_array($this->audience, [AnnouncementAudience::All, AnnouncementAudience::Staff], true);
    }

    public function reachesMembers(): bool
    {
        return in_array($this->audience, [AnnouncementAudience::All, AnnouncementAudience::Members], true);
    }
}
