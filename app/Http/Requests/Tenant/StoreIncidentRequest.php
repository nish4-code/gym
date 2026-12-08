<?php

namespace App\Http\Requests\Tenant;

use App\Enums\IncidentPriority;
use App\Enums\TenantRole;
use App\Models\Incident;
use App\Support\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreIncidentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', Incident::class);
    }

    public function rules(): array
    {
        $tenantId = TenantContext::id();

        return [
            'title' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'location' => ['nullable', 'string', 'max:80'],
            'priority' => ['required', Rule::in(IncidentPriority::values())],
            'assigned_to' => [
                'nullable',
                Rule::exists('users', 'id')->where(fn ($query) => $query
                    ->where('tenant_id', $tenantId)
                    ->whereIn('role', array_map(fn (TenantRole $role) => $role->value, TenantRole::staff()))),
            ],
        ];
    }
}
