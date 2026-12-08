<?php

namespace App\Policies;

use App\Models\InventoryItem;
use App\Models\User;
use App\Support\TenantContext;

class InventoryItemPolicy
{
    public function viewAny(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canViewInventory();
    }

    public function view(User $actor, InventoryItem $item): bool
    {
        return $this->sameTenant($actor, $item) && $actor->role->canViewInventory();
    }

    public function create(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canManageInventory();
    }

    public function update(User $actor, InventoryItem $item): bool
    {
        return $this->sameTenant($actor, $item) && $actor->role->canManageInventory();
    }

    public function delete(User $actor, InventoryItem $item): bool
    {
        return $this->sameTenant($actor, $item) && $actor->role->canManageInventory();
    }

    private function inTenant(User $actor): bool
    {
        return $actor->tenant_id !== null && $actor->tenant_id === TenantContext::id();
    }

    private function sameTenant(User $actor, InventoryItem $item): bool
    {
        return $this->inTenant($actor) && $actor->tenant_id === $item->tenant_id;
    }
}
