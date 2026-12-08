<?php

namespace App\Http\Requests\Tenant;

use App\Models\InventoryItem;
use App\Support\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreInventoryItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', InventoryItem::class);
    }

    public function rules(): array
    {
        $tenantId = TenantContext::id();

        return [
            'name' => [
                'required',
                'string',
                'max:100',
                Rule::unique('inventory_items', 'name')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->whereNull('deleted_at')),
            ],
            'sku' => ['nullable', 'string', 'max:60'],
            'category' => ['nullable', 'string', 'max:60'],
            'unit' => ['required', 'string', 'max:20'],
            'stock' => ['required', 'integer', 'min:0'],
            'min_stock' => ['required', 'integer', 'min:0'],
            'unit_cost_cents' => ['required', 'integer', 'min:0'],
            'supplier' => ['nullable', 'string', 'max:100'],
            'is_active' => ['boolean'],
        ];
    }
}
