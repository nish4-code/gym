<?php

namespace App\Models;

use App\Enums\AccessDirection;
use App\Enums\AccessMethod;
use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AccessLog extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected $fillable = [
        'tenant_id',
        'member_id',
        'class_session_id',
        'registered_by',
        'direction',
        'method',
        'granted',
        'reason',
        'notes',
        'checked_in_at',
    ];

    protected function casts(): array
    {
        return [
            'direction' => AccessDirection::class,
            'method' => AccessMethod::class,
            'granted' => 'boolean',
            'checked_in_at' => 'datetime',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function session(): BelongsTo
    {
        return $this->belongsTo(ClassSession::class, 'class_session_id');
    }

    public function registeredBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'registered_by');
    }
}
