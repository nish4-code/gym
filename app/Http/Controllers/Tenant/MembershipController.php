<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\InvoiceStatus;
use App\Enums\MembershipStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\StoreMembershipRequest;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Membership;
use App\Models\MembershipPlan;
use App\Support\AuditLogger;
use App\Support\InvoiceIssuer;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Carbon;

class MembershipController extends Controller
{
    public function store(StoreMembershipRequest $request, Member $member): RedirectResponse
    {
        $data = $request->validated();
        $plan = MembershipPlan::findOrFail($data['membership_plan_id']);
        $startsOn = Carbon::parse($data['starts_on']);

        $membership = Membership::create([
            'member_id' => $member->id,
            'membership_plan_id' => $plan->id,
            'starts_on' => $startsOn->toDateString(),
            'ends_on' => $startsOn->copy()->addDays($plan->duration_days - 1)->toDateString(),
            'status' => MembershipStatus::Active->value,
            'price_cents' => $plan->price_cents,
            'notes' => $data['notes'] ?? null,
        ]);

        AuditLogger::log('membership.created', $membership, [
            'member_id' => $member->id,
            'plan' => $plan->name,
            'starts_on' => $membership->starts_on->toDateString(),
            'ends_on' => $membership->ends_on->toDateString(),
        ], TenantContext::get());

        InvoiceIssuer::forMembership($membership);

        return back()->with('success', 'Membresia asignada.');
    }

    public function cancel(Member $member, Membership $membership): RedirectResponse
    {
        $this->authorize('update', $member);

        abort_unless($membership->member_id === $member->id, 404);

        if ($membership->effectiveStatus() === MembershipStatus::Cancelled) {
            return back()->with('error', 'La membresia ya esta cancelada.');
        }

        $membership->update([
            'status' => MembershipStatus::Cancelled->value,
            'cancelled_at' => now(),
        ]);

        AuditLogger::log('membership.cancelled', $membership, [
            'member_id' => $member->id,
            'plan' => $membership->plan?->name,
        ], TenantContext::get());

        $invoice = Invoice::where('membership_id', $membership->id)->first();

        if ($invoice && $invoice->isPayable() && ! $invoice->payments()->exists()) {
            $invoice->update([
                'status' => InvoiceStatus::Cancelled->value,
                'cancelled_at' => now(),
            ]);

            AuditLogger::log('invoice.cancelled', $invoice, [
                'number' => $invoice->number,
                'reason' => 'membership_cancelled',
            ], TenantContext::get());
        }

        return back()->with('success', 'Membresia cancelada.');
    }
}
