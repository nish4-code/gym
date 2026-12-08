<?php

namespace App\Policies;

use App\Models\Member;
use App\Models\User;
use App\Support\TenantContext;

class MemberPolicy
{
    public function viewAny(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canViewMembers();
    }

    public function view(User $actor, Member $member): bool
    {
        return $this->sameTenant($actor, $member) && $actor->role->canViewMembers();
    }

    public function create(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canManageMembers();
    }

    public function update(User $actor, Member $member): bool
    {
        return $this->sameTenant($actor, $member) && $actor->role->canManageMembers();
    }

    public function delete(User $actor, Member $member): bool
    {
        return $this->sameTenant($actor, $member) && $actor->role->canDeleteMembers();
    }

    private function inTenant(User $actor): bool
    {
        return $actor->tenant_id !== null && $actor->tenant_id === TenantContext::id();
    }

    private function sameTenant(User $actor, Member $member): bool
    {
        return $this->inTenant($actor) && $actor->tenant_id === $member->tenant_id;
    }
}
