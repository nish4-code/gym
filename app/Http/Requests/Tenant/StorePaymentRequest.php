<?php

namespace App\Http\Requests\Tenant;

use App\Enums\PaymentMethod;
use App\Models\Invoice;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StorePaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('invoice'));
    }

    public function rules(): array
    {
        if (is_array($this->input('payments'))) {
            return [
                'payments' => ['required', 'array', 'min:1', 'max:5'],
                'payments.*.amount_cents' => ['required', 'integer', 'min:1', 'max:100000000'],
                'payments.*.method' => ['required', Rule::in(PaymentMethod::values())],
                'payments.*.reference' => ['nullable', 'string', 'max:100'],
                'notes' => ['nullable', 'string', 'max:500'],
            ];
        }

        return [
            'amount_cents' => ['required', 'integer', 'min:1', 'max:100000000'],
            'method' => ['required', Rule::in(PaymentMethod::values())],
            'reference' => ['nullable', 'string', 'max:100'],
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

                $invoice = $this->route('invoice');

                if (! $invoice instanceof Invoice) {
                    return;
                }

                if (! $invoice->isPayable()) {
                    $validator->errors()->add('amount_cents', 'Este recibo ya no admite cobros.');

                    return;
                }

                $totalCents = is_array($this->input('payments'))
                    ? (int) collect($this->input('payments'))->sum('amount_cents')
                    : $this->integer('amount_cents');

                if ($totalCents > $invoice->balanceCents()) {
                    $validator->errors()->add('amount_cents', 'El importe supera el saldo pendiente del recibo.');
                }
            },
        ];
    }
}
