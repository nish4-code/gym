<?php

namespace App\Policies;

use App\Models\MembershipPlan;
use App\Models\User;
use App\Support\TenantContext;

class MembershipPlanPolicy
{
    public function viewAny(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canManageMembershipPlans();
    }

    public function view(User $actor, MembershipPlan $plan): bool
    {
        return $this->sameTenant($actor, $plan) && $actor->role->canManageMembershipPlans();
    }

    public function create(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canManageMembershipPlans();
    }

    public function update(User $actor, MembershipPlan $plan): bool
    {
        return $this->sameTenant($actor, $plan) && $actor->role->canManageMembershipPlans();
    }

    public function delete(User $actor, MembershipPlan $plan): bool
    {
        return $this->sameTenant($actor, $plan) && $actor->role->canManageMembershipPlans();
    }

    private function inTenant(User $actor): bool
    {
        return $actor->tenant_id !== null && $actor->tenant_id === TenantContext::id();
    }

    private function sameTenant(User $actor, MembershipPlan $plan): bool
    {
        return $this->inTenant($actor) && $actor->tenant_id === $plan->tenant_id;
    }
}
