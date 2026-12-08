<?php

namespace App\Policies;

use App\Models\ClassBooking;
use App\Models\User;
use App\Support\TenantContext;

class ClassBookingPolicy
{
    public function view(User $actor, ClassBooking $booking): bool
    {
        return $this->sameTenant($actor, $booking) && $actor->role->canViewClasses();
    }

    public function update(User $actor, ClassBooking $booking): bool
    {
        return $this->sameTenant($actor, $booking) && $actor->role->canManageAttendance();
    }

    public function cancel(User $actor, ClassBooking $booking): bool
    {
        return $this->sameTenant($actor, $booking) && $actor->role->canManageBookings();
    }

    private function inTenant(User $actor): bool
    {
        return $actor->tenant_id !== null && $actor->tenant_id === TenantContext::id();
    }

    private function sameTenant(User $actor, ClassBooking $booking): bool
    {
        return $this->inTenant($actor) && $actor->tenant_id === $booking->tenant_id;
    }
}
