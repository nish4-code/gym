<?php

namespace App\Policies;

use App\Enums\TenantRole;
use App\Models\User;
use App\Support\TenantContext;

class UserPolicy
{
    public function viewAny(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->canManageTeam();
    }

    public function view(User $actor, User $target): bool
    {
        return $this->sameTenant($actor, $target)
            && ($actor->is($target) || $actor->role->canManageRole($target->role));
    }

    public function create(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->canManageTeam();
    }

    public function update(User $actor, User $target): bool
    {
        if (! $this->sameTenant($actor, $target)) {
            return false;
        }

        if ($actor->is($target)) {
            return true;
        }

        return $actor->role->canManageRole($target->role);
    }

    public function delete(User $actor, User $target): bool
    {
        if (! $this->sameTenant($actor, $target) || $actor->is($target)) {
            return false;
        }

        if (! $actor->role->canManageRole($target->role)) {
            return false;
        }

        if ($target->role === TenantRole::Admin && $this->adminCount($target) <= 1) {
            return false;
        }

        return true;
    }

    private function inTenant(User $actor): bool
    {
        return $actor->tenant_id !== null && $actor->tenant_id === TenantContext::id();
    }

    private function sameTenant(User $actor, User $target): bool
    {
        return $this->inTenant($actor) && $actor->tenant_id === $target->tenant_id;
    }

    private function adminCount(User $target): int
    {
        return User::withoutGlobalScope('tenant')
            ->where('tenant_id', $target->tenant_id)
            ->where('role', TenantRole::Admin->value)
            ->count();
    }
}
