<?php

namespace App\Http\Requests\Tenant;

use App\Models\GymClass;
use App\Support\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreGymClassRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', GymClass::class);
    }

    public function rules(): array
    {
        $tenantId = TenantContext::id();

        return [
            'name' => [
                'required',
                'string',
                'max:80',
                Rule::unique('gym_classes', 'name')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->whereNull('deleted_at')),
            ],
            'description' => ['nullable', 'string', 'max:255'],
            'duration_minutes' => ['required', 'integer', 'min:15', 'max:240'],
            'capacity' => ['required', 'integer', 'min:1', 'max:200'],
            'is_active' => ['boolean'],
        ];
    }
}
