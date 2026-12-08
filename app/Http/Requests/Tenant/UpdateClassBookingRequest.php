<?php

namespace App\Http\Requests\Tenant;

use App\Enums\BookingStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateClassBookingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('booking'));
    }

    public function rules(): array
    {
        return [
            'status' => [
                'required',
                Rule::in([
                    BookingStatus::Booked->value,
                    BookingStatus::Attended->value,
                    BookingStatus::NoShow->value,
                ]),
            ],
        ];
    }
}
