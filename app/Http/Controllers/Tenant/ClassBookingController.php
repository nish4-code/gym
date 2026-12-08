<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\BookingStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\StoreClassBookingRequest;
use App\Http\Requests\Tenant\UpdateClassBookingRequest;
use App\Models\ClassBooking;
use App\Models\ClassSession;
use App\Models\Member;
use App\Support\AuditLogger;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;

class ClassBookingController extends Controller
{
    public function store(StoreClassBookingRequest $request, ClassSession $session): RedirectResponse
    {
        $data = $request->validated();
        $member = Member::findOrFail($data['member_id']);
        $existing = $session->bookings()->where('member_id', $member->id)->first();

        if ($existing) {
            $existing->update([
                'status' => BookingStatus::Booked->value,
                'booked_at' => now(),
                'cancelled_at' => null,
                'booked_by' => $request->user()->id,
                'notes' => $data['notes'] ?? $existing->notes,
            ]);

            $booking = $existing;
        } else {
            $booking = ClassBooking::create([
                'class_session_id' => $session->id,
                'member_id' => $member->id,
                'booked_by' => $request->user()->id,
                'status' => BookingStatus::Booked->value,
                'booked_at' => now(),
                'notes' => $data['notes'] ?? null,
            ]);
        }

        AuditLogger::log('class_booking.created', $booking, [
            'class_session_id' => $session->id,
            'member' => $member->fullName(),
        ], TenantContext::get());

        return back()->with('success', 'Reserva registrada.');
    }

    public function update(UpdateClassBookingRequest $request, ClassBooking $booking): RedirectResponse
    {
        $data = $request->validated();

        if (! $booking->isActive()) {
            return back()->with('error', 'La reserva ya esta cancelada.');
        }

        $booking->update([
            'status' => $data['status'],
        ]);

        AuditLogger::log('class_booking.attendance', $booking, [
            'class_session_id' => $booking->class_session_id,
            'status' => $booking->status->value,
        ], TenantContext::get());

        return back()->with('success', 'Asistencia actualizada.');
    }

    public function destroy(ClassBooking $booking): RedirectResponse
    {
        $this->authorize('cancel', $booking);

        if (! $booking->isActive()) {
            return back()->with('error', 'La reserva ya esta cancelada.');
        }

        $booking->update([
            'status' => BookingStatus::Cancelled->value,
            'cancelled_at' => now(),
        ]);

        AuditLogger::log('class_booking.cancelled', $booking, [
            'class_session_id' => $booking->class_session_id,
        ], TenantContext::get());

        return back()->with('success', 'Reserva cancelada.');
    }
}
