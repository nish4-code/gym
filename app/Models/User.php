<?php

namespace App\Models;

use App\Enums\TenantRole;
use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use BelongsToTenant, HasFactory, HasUuids, Notifiable;

    protected $fillable = [
        'tenant_id',
        'name',
        'email',
        'password',
        'role',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => TenantRole::class,
        ];
    }

    public function isAdmin(): bool
    {
        return $this->role === TenantRole::Admin;
    }

    public function isManager(): bool
    {
        return $this->role === TenantRole::Manager;
    }

    public function isStaff(): bool
    {
        return $this->role->isStaff();
    }

    public function canManageTeam(): bool
    {
        return $this->role->canManageTeam();
    }

    public function roleLabel(): string
    {
        return $this->role->label();
    }
}
