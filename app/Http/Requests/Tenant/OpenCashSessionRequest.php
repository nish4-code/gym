<?php

namespace App\Http\Requests\Tenant;

use App\Enums\CashSessionStatus;
use App\Models\CashSession;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class OpenCashSessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', CashSession::class);
    }

    public function rules(): array
    {
        return [
            'opening_cents' => ['required', 'integer', 'min:0', 'max:100000000'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $open = CashSession::where('status', CashSessionStatus::Open->value)->exists();

                if ($open) {
                    $validator->errors()->add('opening_cents', 'Ya hay una caja abierta en este gimnasio.');
                }
            },
        ];
    }
}
