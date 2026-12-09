<?php

namespace App\Http\Requests\Tenant;

use App\Models\MembershipPlan;
use App\Support\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreMembershipPlanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', MembershipPlan::class);
    }

    public function rules(): array
    {
        $tenantId = TenantContext::id();

        return [
            'name' => [
                'required',
                'string',
                'max:100',
                Rule::unique('membership_plans', 'name')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->whereNull('deleted_at')),
            ],
            'description' => ['nullable', 'string', 'max:255'],
            'price_cents' => ['required', 'integer', 'min:0', 'max:100000000'],
            'duration_days' => ['required', 'integer', 'min:1', 'max:3650'],
            'included_members' => ['nullable', 'integer', 'min:1', 'max:10'],
            'is_active' => ['boolean'],
        ];
    }
}
