<?php

namespace App\Http\Requests\Tenant;

use App\Enums\DocumentType;
use App\Enums\MemberStatus;
use App\Models\Member;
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
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $tenant = TenantContext::get();
                $limit = $tenant?->plan?->max_members;

                if ($limit === null) {
                    return;
                }

                $used = Member::withoutGlobalScope('tenant')
                    ->where('tenant_id', $tenant->id)
                    ->count();

                if ($used >= $limit) {
                    $validator->errors()->add(
                        'plan',
                        "El plan {$tenant->plan->name} permite {$limit} socios y ya estan en uso.",
                    );
                }
            },
        ];
    }
}
