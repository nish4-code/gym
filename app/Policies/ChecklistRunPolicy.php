<?php

namespace App\Policies;

use App\Models\ChecklistRun;
use App\Models\User;
use App\Support\TenantContext;

class ChecklistRunPolicy
{
    public function view(User $actor, ChecklistRun $run): bool
    {
        return $this->sameTenant($actor, $run) && $actor->role->canViewChecklists();
    }

    public function update(User $actor, ChecklistRun $run): bool
    {
        return $this->sameTenant($actor, $run) && $actor->role->canViewChecklists();
    }

    private function inTenant(User $actor): bool
    {
        return $actor->tenant_id !== null && $actor->tenant_id === TenantContext::id();
    }

    private function sameTenant(User $actor, ChecklistRun $run): bool
    {
        return $this->inTenant($actor) && $actor->tenant_id === $run->tenant_id;
    }
}
