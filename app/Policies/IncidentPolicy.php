<?php

namespace App\Policies;

use App\Models\Incident;
use App\Models\User;
use App\Support\TenantContext;

class IncidentPolicy
{
    public function viewAny(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canViewIncidents();
    }

    public function view(User $actor, Incident $incident): bool
    {
        return $this->sameTenant($actor, $incident) && $actor->role->canViewIncidents();
    }

    public function create(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canViewIncidents();
    }

    public function update(User $actor, Incident $incident): bool
    {
        return $this->sameTenant($actor, $incident) && $actor->role->canManageIncidents();
    }

    public function delete(User $actor, Incident $incident): bool
    {
        return $this->sameTenant($actor, $incident) && $actor->role->canManageIncidents();
    }

    private function inTenant(User $actor): bool
    {
        return $actor->tenant_id !== null && $actor->tenant_id === TenantContext::id();
    }

    private function sameTenant(User $actor, Incident $incident): bool
    {
        return $this->inTenant($actor) && $actor->tenant_id === $incident->tenant_id;
    }
}
