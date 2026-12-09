<?php

namespace App\Http\Requests\Tenant;

use App\Enums\DocumentType;
use App\Enums\MemberStatus;
use App\Models\Member;
use App\Models\MembershipPlan;
use App\Support\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', Member::class);
    }

    public function rules(): array
    {
        $tenantId = TenantContext::id();

        return [
            'first_name' => ['required', 'string', 'max:80'],
            'last_name' => ['required', 'string', 'max:80'],
            'document_type' => ['required', Rule::in(DocumentType::values())],
            'document_number' => [
                'required',
                'string',
                'max:30',
                Rule::unique('members', 'document_number')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->whereNull('deleted_at')),
            ],
            'email' => ['nullable', 'string', 'email', 'max:150'],
            'phone' => ['nullable', 'string', 'max:30'],
            'birthdate' => ['nullable', 'date', 'before:today'],
            'gender' => ['nullable', Rule::in(['male', 'female', 'other', 'unspecified'])],
            'address' => ['nullable', 'string', 'max:200'],
            'emergency_contact_name' => ['nullable', 'string', 'max:120'],
            'emergency_contact_phone' => ['nullable', 'string', 'max:30'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'status' => ['required', Rule::in(MemberStatus::values())],
            'joined_at' => ['required', 'date'],
            'membership_plan_id' => [
                'nullable',
                'required_with:starts_on',
                Rule::exists('membership_plans', 'id')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->where('is_active', true)->whereNull('deleted_at')),
            ],
            'starts_on' => ['nullable', 'required_with:membership_plan_id', 'date'],
            'companion_member_ids' => ['nullable', 'array'],
            'companion_member_ids.*' => [
                'uuid',
                'distinct',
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
                Rule::notIn([$this->input('document_number')]),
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

                $companionIds = array_values(array_filter($this->input('companion_member_ids', [])));
                $newCompanions = $this->input('new_companions', []);
                $totalCompanions = count($companionIds) + count($newCompanions);

                $tenant = TenantContext::get();
                $limit = $tenant?->plan?->max_members;

                if ($limit !== null) {
                    $used = Member::withoutGlobalScope('tenant')
                        ->where('tenant_id', $tenant->id)
                        ->count();

                    if ($used + 1 + count($newCompanions) > $limit) {
                        $validator->errors()->add(
                            'plan',
                            "El plan {$tenant->plan->name} permite {$limit} clientes y no hay cupo suficiente.",
                        );

                        return;
                    }
                }

                if ($totalCompanions === 0) {
                    return;
                }

                if (! $this->filled('membership_plan_id')) {
                    $validator->errors()->add('companion_member_ids', 'Selecciona un plan promocional para agregar acompañantes.');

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

                if (count($companionIds) > 0 && $this->filled('starts_on')) {
                    $startsOn = $this->date('starts_on');
                    $companions = Member::whereIn('id', $companionIds)->get();

                    foreach ($companions as $companion) {
                        $overlap = $companion->memberships()
                            ->where('status', '!=', 'cancelled')
                            ->whereDate('ends_on', '>=', $startsOn)
                            ->exists();

                        if ($overlap) {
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
