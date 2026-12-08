<?php

namespace App\Http\Requests\Tenant;

use App\Support\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateInventoryItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('item'));
    }

    public function rules(): array
    {
        $tenantId = TenantContext::id();
        $item = $this->route('item');

        return [
            'name' => [
                'required',
                'string',
                'max:100',
                Rule::unique('inventory_items', 'name')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->whereNull('deleted_at'))
                    ->ignore($item?->id),
            ],
            'sku' => ['nullable', 'string', 'max:60'],
            'category' => ['nullable', 'string', 'max:60'],
            'unit' => ['required', 'string', 'max:20'],
            'min_stock' => ['required', 'integer', 'min:0'],
            'unit_cost_cents' => ['required', 'integer', 'min:0'],
            'supplier' => ['nullable', 'string', 'max:100'],
            'is_active' => ['boolean'],
        ];
    }
}
