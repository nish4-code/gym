<?php

namespace App\Http\Requests\Tenant;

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

        return [
            'membership_plan_id' => [
                'required',
                Rule::exists('membership_plans', 'id')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->where('is_active', true)->whereNull('deleted_at')),
            ],
            'starts_on' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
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
                        'El socio ya tiene una membresia vigente. Indica una fecha posterior a su vencimiento.',
                    );
                }
            },
        ];
    }
}
