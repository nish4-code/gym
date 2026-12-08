<?php

namespace App\Policies;

use App\Models\ChecklistTemplate;
use App\Models\User;
use App\Support\TenantContext;

class ChecklistTemplatePolicy
{
    public function viewAny(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canViewChecklists();
    }

    public function view(User $actor, ChecklistTemplate $template): bool
    {
        return $this->sameTenant($actor, $template) && $actor->role->canViewChecklists();
    }

    public function create(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canManageChecklists();
    }

    public function update(User $actor, ChecklistTemplate $template): bool
    {
        return $this->sameTenant($actor, $template) && $actor->role->canManageChecklists();
    }

    public function delete(User $actor, ChecklistTemplate $template): bool
    {
        return $this->sameTenant($actor, $template) && $actor->role->canManageChecklists();
    }

    private function inTenant(User $actor): bool
    {
        return $actor->tenant_id !== null && $actor->tenant_id === TenantContext::id();
    }

    private function sameTenant(User $actor, ChecklistTemplate $template): bool
    {
        return $this->inTenant($actor) && $actor->tenant_id === $template->tenant_id;
    }
}
