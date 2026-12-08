<?php

namespace App\Policies;

use App\Models\Announcement;
use App\Models\User;
use App\Support\TenantContext;

class AnnouncementPolicy
{
    public function viewAny(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canViewAnnouncements();
    }

    public function view(User $actor, Announcement $announcement): bool
    {
        return $this->sameTenant($actor, $announcement) && $actor->role->canViewAnnouncements();
    }

    public function create(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canManageAnnouncements();
    }

    public function update(User $actor, Announcement $announcement): bool
    {
        return $this->sameTenant($actor, $announcement) && $actor->role->canManageAnnouncements();
    }

    public function delete(User $actor, Announcement $announcement): bool
    {
        return $this->sameTenant($actor, $announcement) && $actor->role->canManageAnnouncements();
    }

    private function inTenant(User $actor): bool
    {
        return $actor->tenant_id !== null && $actor->tenant_id === TenantContext::id();
    }

    private function sameTenant(User $actor, Announcement $announcement): bool
    {
        return $this->inTenant($actor) && $actor->tenant_id === $announcement->tenant_id;
    }
}
