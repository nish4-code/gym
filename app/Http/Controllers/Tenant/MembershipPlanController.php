<?php

namespace App\Http\Controllers\Tenant;

use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\StoreMembershipPlanRequest;
use App\Http\Requests\Tenant\UpdateMembershipPlanRequest;
use App\Models\MembershipPlan;
use App\Support\AuditLogger;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class MembershipPlanController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', MembershipPlan::class);

        $plans = MembershipPlan::query()
            ->withCount('memberships')
            ->orderBy('name')
            ->get()
            ->map(fn (MembershipPlan $plan) => [
                'id' => $plan->id,
                'name' => $plan->name,
                'description' => $plan->description,
                'price_cents' => $plan->price_cents,
                'duration_days' => $plan->duration_days,
                'included_members' => $plan->included_members ?? 1,
                'is_active' => $plan->is_active,
                'memberships_count' => $plan->memberships_count,
                'can_update' => $request->user()->can('update', $plan),
                'can_delete' => $request->user()->can('delete', $plan),
            ]);

        return Inertia::render('tenant/membership-plans/index', [
            'plans' => $plans,
            'can_create' => $request->user()->can('create', MembershipPlan::class),
        ]);
    }

    public function create(): Response
    {
        $this->authorize('create', MembershipPlan::class);

        return Inertia::render('tenant/membership-plans/create');
    }

    public function store(StoreMembershipPlanRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $data['included_members'] = $data['included_members'] ?? 1;

        $plan = MembershipPlan::create($data);

        AuditLogger::log('membership_plan.created', $plan, [
            'name' => $plan->name,
            'duration_days' => $plan->duration_days,
        ], TenantContext::get());

        return redirect('/app/membership-plans')->with('success', 'Plan de membresia creado.');
    }

    public function edit(Request $request, MembershipPlan $plan): Response
    {
        $this->authorize('update', $plan);

        return Inertia::render('tenant/membership-plans/edit', [
            'plan' => [
                'id' => $plan->id,
                'name' => $plan->name,
                'description' => $plan->description,
                'price_cents' => $plan->price_cents,
                'duration_days' => $plan->duration_days,
                'included_members' => $plan->included_members ?? 1,
                'is_active' => $plan->is_active,
            ],
        ]);
    }

    public function update(UpdateMembershipPlanRequest $request, MembershipPlan $plan): RedirectResponse
    {
        $data = $request->validated();
        $data['included_members'] = $data['included_members'] ?? ($plan->included_members ?? 1);

        $plan->update($data);

        AuditLogger::log('membership_plan.updated', $plan, [
            'name' => $plan->name,
            'is_active' => $plan->is_active,
        ], TenantContext::get());

        return redirect('/app/membership-plans')->with('success', 'Plan de membresia actualizado.');
    }

    public function destroy(MembershipPlan $plan): RedirectResponse
    {
        $this->authorize('delete', $plan);

        if ($plan->memberships()->exists()) {
            return back()->with('error', 'No puedes eliminar un plan con membresias asociadas.');
        }

        $metadata = ['name' => $plan->name];

        $plan->delete();

        AuditLogger::log('membership_plan.removed', $plan, $metadata, TenantContext::get());

        return redirect('/app/membership-plans')->with('success', 'Plan de membresia eliminado.');
    }
}
