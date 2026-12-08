<?php

namespace App\Http\Requests\Tenant;

use App\Enums\ClassSessionStatus;
use App\Enums\TenantRole;
use App\Support\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateClassSessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('session'));
    }

    public function rules(): array
    {
        $tenantId = TenantContext::id();

        return [
            'trainer_id' => [
                'nullable',
                Rule::exists('users', 'id')->where(fn ($query) => $query
                    ->where('tenant_id', $tenantId)
                    ->whereIn('role', [
                        TenantRole::Admin->value,
                        TenantRole::Manager->value,
                        TenantRole::Trainer->value,
                    ])),
            ],
            'room' => ['nullable', 'string', 'max:60'],
            'starts_at' => ['sometimes', 'required', 'date'],
            'capacity' => ['required', 'integer', 'min:1', 'max:200'],
            'status' => ['required', Rule::in(ClassSessionStatus::values())],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
