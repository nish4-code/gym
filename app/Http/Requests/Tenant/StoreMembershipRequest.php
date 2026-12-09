<?php

namespace App\Http\Requests\Tenant;

use App\Models\Member;
use App\Models\MembershipPlan;
use App\Support\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreMembershipRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('member'));
    }

    public function rules(): array
    {
        $tenantId = TenantContext::id();
        $member = $this->route('member');

        return [
            'membership_plan_id' => [
                'required',
                Rule::exists('membership_plans', 'id')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->where('is_active', true)->whereNull('deleted_at')),
            ],
            'starts_on' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'companion_member_ids' => ['nullable', 'array'],
            'companion_member_ids.*' => [
                'uuid',
                'distinct',
                Rule::notIn([$member?->id]),
                Rule::exists('members', 'id')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->whereNull('deleted_at')),
            ],
            'new_companions' => ['nullable', 'array'],
            'new_companions.*.first_name' => ['required', 'string', 'max:80'],
            'new_companions.*.last_name' => ['required', 'string', 'max:80'],
            'new_companions.*.document_number' => [
                'required',
                'string',
                'max:30',
                'distinct',
                Rule::unique('members', 'document_number')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->whereNull('deleted_at')),
            ],
            'new_companions.*.phone' => ['nullable', 'string', 'max:30'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $member = $this->route('member');
                $startsOn = $this->date('starts_on');

                $overlap = $member->memberships()
                    ->where('status', '!=', 'cancelled')
                    ->whereDate('ends_on', '>=', $startsOn)
                    ->exists();

                if ($overlap) {
                    $validator->errors()->add(
                        'starts_on',
                        'El cliente ya tiene una membresia vigente. Indica una fecha posterior a su vencimiento.',
                    );

                    return;
                }

                $companionIds = array_values(array_filter($this->input('companion_member_ids', [])));
                $newCompanions = $this->input('new_companions', []);
                $totalCompanions = count($companionIds) + count($newCompanions);

                if ($totalCompanions === 0) {
                    return;
                }

                $plan = MembershipPlan::find($this->input('membership_plan_id'));
                $maxCompanions = max(0, ($plan?->included_members ?? 1) - 1);

                if ($totalCompanions > $maxCompanions) {
                    $validator->errors()->add(
                        'companion_member_ids',
                        "Este plan admite hasta {$maxCompanions} acompañantes adicionales.",
                    );

                    return;
                }

                if (count($newCompanions) > 0) {
                    $tenant = TenantContext::get();
                    $limit = $tenant?->plan?->max_members;

                    if ($limit !== null) {
                        $used = Member::withoutGlobalScope('tenant')
                            ->where('tenant_id', $tenant->id)
                            ->count();

                        if ($used + count($newCompanions) > $limit) {
                            $validator->errors()->add(
                                'new_companions',
                                "El plan {$tenant->plan->name} permite hasta {$limit} clientes registrados.",
                            );

                            return;
                        }
                    }
                }

                if (count($companionIds) > 0) {
                    $companions = Member::whereIn('id', $companionIds)->get();

                    foreach ($companions as $companion) {
                        $companionOverlap = $companion->memberships()
                            ->where('status', '!=', 'cancelled')
                            ->whereDate('ends_on', '>=', $startsOn)
                            ->exists();

                        if ($companionOverlap) {
                            $validator->errors()->add(
                                'companion_member_ids',
                                "{$companion->fullName()} ya tiene una membresia vigente en esa fecha.",
                            );
                        }
                    }
                }
            },
        ];
    }
}
