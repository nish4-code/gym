<?php

namespace App\Http\Requests\Tenant;

use App\Enums\AccessDirection;
use App\Enums\AccessMethod;
use App\Models\AccessLog;
use App\Support\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreAccessLogRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', AccessLog::class);
    }

    public function rules(): array
    {
        $tenantId = TenantContext::id();

        return [
            'member_id' => [
                'nullable',
                'required_without:code',
                Rule::exists('members', 'id')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->whereNull('deleted_at')),
            ],
            'code' => ['nullable', 'required_without:member_id', 'string', 'max:120'],
            'class_session_id' => [
                'nullable',
                Rule::exists('class_sessions', 'id')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)),
            ],
            'direction' => ['required', Rule::in([...AccessDirection::values(), 'auto'])],
            'method' => ['required', Rule::in(AccessMethod::values())],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }
}
