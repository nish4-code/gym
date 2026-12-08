<?php

namespace App\Policies;

use App\Models\ClassSession;
use App\Models\User;
use App\Support\TenantContext;

class ClassSessionPolicy
{
    public function viewAny(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canViewClasses();
    }

    public function view(User $actor, ClassSession $session): bool
    {
        return $this->sameTenant($actor, $session) && $actor->role->canViewClasses();
    }

    public function create(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canManageClasses();
    }

    public function update(User $actor, ClassSession $session): bool
    {
        return $this->sameTenant($actor, $session) && $actor->role->canManageClasses();
    }

    public function delete(User $actor, ClassSession $session): bool
    {
        return $this->sameTenant($actor, $session) && $actor->role->canManageClasses();
    }

    public function book(User $actor, ClassSession $session): bool
    {
        return $this->sameTenant($actor, $session) && $actor->role->canManageBookings();
    }

    public function attendance(User $actor, ClassSession $session): bool
    {
        return $this->sameTenant($actor, $session) && $actor->role->canManageAttendance();
    }

    private function inTenant(User $actor): bool
    {
        return $actor->tenant_id !== null && $actor->tenant_id === TenantContext::id();
    }

    private function sameTenant(User $actor, ClassSession $session): bool
    {
        return $this->inTenant($actor) && $actor->tenant_id === $session->tenant_id;
    }
}
