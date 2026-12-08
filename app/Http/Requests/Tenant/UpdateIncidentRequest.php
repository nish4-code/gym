<?php

namespace App\Http\Requests\Tenant;

use App\Enums\IncidentPriority;
use App\Enums\IncidentStatus;
use App\Enums\TenantRole;
use App\Support\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateIncidentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('incident'));
    }

    public function rules(): array
    {
        $tenantId = TenantContext::id();

        return [
            'priority' => ['required', Rule::in(IncidentPriority::values())],
            'status' => ['required', Rule::in(IncidentStatus::values())],
            'assigned_to' => [
                'nullable',
                Rule::exists('users', 'id')->where(fn ($query) => $query
                    ->where('tenant_id', $tenantId)
                    ->whereIn('role', array_map(fn (TenantRole $role) => $role->value, TenantRole::staff()))),
            ],
            'resolution' => [
                'nullable',
                'string',
                'max:2000',
                Rule::requiredIf($this->input('status') === IncidentStatus::Resolved->value),
            ],
        ];
    }
}
