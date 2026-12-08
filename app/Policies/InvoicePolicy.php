<?php

namespace App\Policies;

use App\Models\Invoice;
use App\Models\User;
use App\Support\TenantContext;

class InvoicePolicy
{
    public function viewAny(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canViewBilling();
    }

    public function view(User $actor, Invoice $invoice): bool
    {
        return $this->sameTenant($actor, $invoice) && $actor->role->canViewBilling();
    }

    public function create(User $actor): bool
    {
        return $this->inTenant($actor) && $actor->role->canManageBilling();
    }

    public function update(User $actor, Invoice $invoice): bool
    {
        return $this->sameTenant($actor, $invoice) && $actor->role->canManageBilling();
    }

    public function cancel(User $actor, Invoice $invoice): bool
    {
        return $this->sameTenant($actor, $invoice) && $actor->role->canDeleteInvoices();
    }

    public function delete(User $actor, Invoice $invoice): bool
    {
        return $this->sameTenant($actor, $invoice) && $actor->role->canDeleteInvoices();
    }

    private function inTenant(User $actor): bool
    {
        return $actor->tenant_id !== null && $actor->tenant_id === TenantContext::id();
    }

    private function sameTenant(User $actor, Invoice $invoice): bool
    {
        return $this->inTenant($actor) && $actor->tenant_id === $invoice->tenant_id;
    }
}
