<?php

namespace App\Http\Requests\Tenant;

use App\Enums\TenantRole;
use App\Models\ClassSession;
use App\Support\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreClassSessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', ClassSession::class);
    }

    public function rules(): array
    {
        $tenantId = TenantContext::id();

        return [
            'gym_class_id' => [
                'required',
                Rule::exists('gym_classes', 'id')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->whereNull('deleted_at')),
            ],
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
            'starts_at' => ['required', 'date', 'after:now'],
            'capacity' => ['required', 'integer', 'min:1', 'max:200'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
