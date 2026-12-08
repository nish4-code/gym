<?php

namespace App\Http\Requests\Tenant;

use App\Enums\CashMovementType;
use App\Models\CashSession;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCashMovementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', CashSession::class);
    }

    public function rules(): array
    {
        return [
            'type' => ['required', Rule::in(CashMovementType::values())],
            'concept' => ['required', 'string', 'max:120'],
            'amount_cents' => ['required', 'integer', 'min:1', 'max:100000000'],
        ];
    }
}
