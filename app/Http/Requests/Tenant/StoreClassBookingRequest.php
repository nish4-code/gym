<?php

namespace App\Http\Requests\Tenant;

use App\Enums\BookingStatus;
use App\Models\Member;
use App\Support\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreClassBookingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('book', $this->route('session'));
    }

    public function rules(): array
    {
        $tenantId = TenantContext::id();

        return [
            'member_id' => [
                'required',
                Rule::exists('members', 'id')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->whereNull('deleted_at')),
            ],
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

                $session = $this->route('session');
                $member = Member::find($this->input('member_id'));

                if (! $session->isScheduled()) {
                    $validator->errors()->add('member_id', 'La sesión no admite reservas.');

                    return;
                }

                if (! $member || ! $member->isActive()) {
                    $validator->errors()->add('member_id', 'El socio no está activo.');

                    return;
                }

                if (! $member->currentMembership()) {
                    $validator->errors()->add('member_id', 'El socio no tiene una membresía vigente.');

                    return;
                }

                $existing = $session->bookings()->where('member_id', $member->id)->first();

                if ($existing && $existing->status !== BookingStatus::Cancelled) {
                    $validator->errors()->add('member_id', 'El socio ya tiene una reserva en esta sesión.');

                    return;
                }

                if (! $existing && $session->isFull()) {
                    $validator->errors()->add('member_id', 'La sesión ha alcanzado su aforo máximo.');
                }
            },
        ];
    }
}
