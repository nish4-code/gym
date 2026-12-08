<?php

namespace App\Policies;

use App\Models\CashSession;
use App\Models\User;
use App\Support\TenantContext;

class CashSessionPolicy
{
    public function viewAny(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canViewBilling();
    }

    public function view(User $actor, CashSession $session): bool
    {
        return $this->sameTenant($actor, $session) && $actor->role->canViewBilling();
    }

    public function create(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canManageCash();
    }

    public function update(User $actor, CashSession $session): bool
    {
        return $this->sameTenant($actor, $session) && $actor->role->canManageCash();
    }

    public function close(User $actor, CashSession $session): bool
    {
        return $this->sameTenant($actor, $session) && $actor->role->canCloseCash();
    }

    private function inTenant(User $actor): bool
    {
        return $actor->tenant_id !== null && $actor->tenant_id === TenantContext::id();
    }

    private function sameTenant(User $actor, CashSession $session): bool
    {
        return $this->inTenant($actor) && $actor->tenant_id === $session->tenant_id;
    }
}
