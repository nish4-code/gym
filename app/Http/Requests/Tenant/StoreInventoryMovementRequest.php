<?php

namespace App\Http\Requests\Tenant;

use App\Enums\InventoryMovementType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreInventoryMovementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('item'));
    }

    public function rules(): array
    {
        return [
            'type' => ['required', Rule::in(InventoryMovementType::values())],
            'quantity' => ['required', 'integer', 'not_in:0'],
            'unit_cost_cents' => ['nullable', 'integer', 'min:0'],
            'supplier' => ['nullable', 'string', 'max:100'],
            'reference' => ['nullable', 'string', 'max:60'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }
}
