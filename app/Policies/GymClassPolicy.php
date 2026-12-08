<?php

namespace App\Policies;

use App\Models\GymClass;
use App\Models\User;
use App\Support\TenantContext;

class GymClassPolicy
{
    public function viewAny(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canViewClasses();
    }

    public function view(User $actor, GymClass $gymClass): bool
    {
        return $this->sameTenant($actor, $gymClass) && $actor->role->canViewClasses();
    }

    public function create(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canManageClasses();
    }

    public function update(User $actor, GymClass $gymClass): bool
    {
        return $this->sameTenant($actor, $gymClass) && $actor->role->canManageClasses();
    }

    public function delete(User $actor, GymClass $gymClass): bool
    {
        return $this->sameTenant($actor, $gymClass) && $actor->role->canManageClasses();
    }

    private function inTenant(User $actor): bool
    {
        return $actor->tenant_id !== null && $actor->tenant_id === TenantContext::id();
    }

    private function sameTenant(User $actor, GymClass $gymClass): bool
    {
        return $this->inTenant($actor) && $actor->tenant_id === $gymClass->tenant_id;
    }
}
