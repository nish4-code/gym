<?php

namespace App\Http\Controllers\Central;

use App\Http\Controllers\Controller;
use App\Http\Requests\Central\StorePlanRequest;
use App\Http\Requests\Central\UpdatePlanRequest;
use App\Models\Plan;
use App\Support\AuditLogger;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class PlanController extends Controller
{
    public function index(): Response
    {
        $plans = Plan::query()
            ->withCount('tenants')
            ->orderBy('price_cents')
            ->get();

        return Inertia::render('central/plans/index', [
            'plans' => $plans,
            'modules' => config('tenancy.modules'),
        ]);
    }

    public function store(StorePlanRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $data['modules'] = array_values($data['modules']);

        $plan = Plan::create($data);

        AuditLogger::log('plan.created', $plan, [
            'name' => $plan->name,
            'slug' => $plan->slug,
            'price_cents' => $plan->price_cents,
        ]);

        return back()->with('success', "Plan {$plan->name} creado.");
    }

    public function update(UpdatePlanRequest $request, Plan $plan): RedirectResponse
    {
        $data = $request->validated();
        $data['modules'] = array_values($data['modules']);

        $plan->update($data);

        AuditLogger::log('plan.updated', $plan, [
            'name' => $plan->name,
            'slug' => $plan->slug,
            'price_cents' => $plan->price_cents,
            'max_users' => $plan->max_users,
            'max_members' => $plan->max_members,
        ]);

        return back()->with('success', "Plan {$plan->name} actualizado.");
    }
}
