<?php

namespace App\Http\Requests\Tenant;

use App\Enums\ChecklistFrequency;
use App\Models\ChecklistTemplate;
use App\Support\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreChecklistTemplateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', ChecklistTemplate::class);
    }

    public function rules(): array
    {
        $tenantId = TenantContext::id();

        return [
            'name' => [
                'required',
                'string',
                'max:100',
                Rule::unique('checklist_templates', 'name')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->whereNull('deleted_at')),
            ],
            'description' => ['nullable', 'string', 'max:255'],
            'frequency' => ['required', Rule::in(ChecklistFrequency::values())],
            'is_active' => ['boolean'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.label' => ['required', 'string', 'max:120'],
        ];
    }
}
