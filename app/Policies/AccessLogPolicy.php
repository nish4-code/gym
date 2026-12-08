<?php

namespace App\Policies;

use App\Models\AccessLog;
use App\Models\User;
use App\Support\TenantContext;

class AccessLogPolicy
{
    public function viewAny(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canViewAccess();
    }

    public function view(User $actor, AccessLog $log): bool
    {
        return $this->sameTenant($actor, $log) && $actor->role->canViewAccess();
    }

    public function create(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canManageAccess();
    }

    private function inTenant(User $actor): bool
    {
        return $actor->tenant_id !== null && $actor->tenant_id === TenantContext::id();
    }

    private function sameTenant(User $actor, AccessLog $log): bool
    {
        return $this->inTenant($actor) && $actor->tenant_id === $log->tenant_id;
    }
}
