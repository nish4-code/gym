<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\DocumentType;
use App\Enums\InvoiceStatus;
use App\Enums\MembershipStatus;
use App\Enums\MemberStatus;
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
use Illuminate\Support\Facades\DB;

class MembershipController extends Controller
{
    public function store(StoreMembershipRequest $request, Member $member): RedirectResponse
    {
        $data = $request->validated();
        $plan = MembershipPlan::findOrFail($data['membership_plan_id']);
        $startsOn = Carbon::parse($data['starts_on']);
        $endsOn = $startsOn->copy()->addDays($plan->duration_days);
        $companionIds = array_values(array_filter($data['companion_member_ids'] ?? []));
        $newCompanionsData = $data['new_companions'] ?? [];

        $result = DB::transaction(function () use ($data, $member, $plan, $startsOn, $endsOn, $companionIds, $newCompanionsData) {
            $membership = Membership::create([
                'member_id' => $member->id,
                'membership_plan_id' => $plan->id,
                'starts_on' => $startsOn->toDateString(),
                'ends_on' => $endsOn->toDateString(),
                'status' => MembershipStatus::Active->value,
                'price_cents' => $plan->price_cents,
                'notes' => $data['notes'] ?? null,
            ]);

            if (! $member->isActive()) {
                $member->update(['status' => MemberStatus::Active->value]);
            }

            $companions = count($companionIds) > 0
                ? Member::whereIn('id', $companionIds)->get()
                : collect();

            foreach ($newCompanionsData as $newCompanion) {
                $createdMember = Member::create([
                    'first_name' => $newCompanion['first_name'],
                    'last_name' => $newCompanion['last_name'],
                    'document_type' => DocumentType::Dni->value,
                    'document_number' => $newCompanion['document_number'],
                    'phone' => $newCompanion['phone'] ?? null,
                    'status' => MemberStatus::Active->value,
                    'joined_at' => now()->toDateString(),
                ]);

                AuditLogger::log('member.created', $createdMember, [
                    'status' => $createdMember->status->value,
                    'document_number' => $createdMember->document_number,
                    'source' => 'promotion_companion',
                ], TenantContext::get());

                $companions->push($createdMember);
            }

            foreach ($companions as $companion) {
                $companionMembership = Membership::create([
                    'member_id' => $companion->id,
                    'membership_plan_id' => $plan->id,
                    'parent_membership_id' => $membership->id,
                    'starts_on' => $startsOn->toDateString(),
                    'ends_on' => $endsOn->toDateString(),
                    'status' => MembershipStatus::Active->value,
                    'price_cents' => 0,
                    'notes' => "Incluido en {$plan->name} (titular: {$member->fullName()})",
                ]);

                if (! $companion->isActive()) {
                    $companion->update(['status' => MemberStatus::Active->value]);
                }

                AuditLogger::log('membership.created', $companionMembership, [
                    'member_id' => $companion->id,
                    'plan' => $plan->name,
                    'parent_membership_id' => $membership->id,
                    'starts_on' => $companionMembership->starts_on->toDateString(),
                    'ends_on' => $companionMembership->ends_on->toDateString(),
                ], TenantContext::get());
            }

            $invoice = InvoiceIssuer::forMembership($membership);

            if ($companions->isNotEmpty()) {
                $names = collect([$member->fullName(), ...$companions->map(fn (Member $item) => $item->fullName())->all()])->implode(' + ');
                $invoice->update([
                    'concept' => "Membresia {$plan->name} ({$names})",
                ]);
            }

            return [$membership, $companions];
        });

        [$membership, $companions] = $result;

        AuditLogger::log('membership.created', $membership, [
            'member_id' => $member->id,
            'plan' => $plan->name,
            'starts_on' => $membership->starts_on->toDateString(),
            'ends_on' => $membership->ends_on->toDateString(),
            'companions_count' => $companions->count(),
        ], TenantContext::get());

        $message = $companions->isNotEmpty()
            ? 'Promocion activada para '.(1 + $companions->count()).' clientes con un unico recibo.'
            : 'Membresia asignada.';

        return back()->with('success', $message);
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
