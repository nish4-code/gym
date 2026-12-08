<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\BookingStatus;
use App\Enums\ClassSessionStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\StoreClassSessionRequest;
use App\Http\Requests\Tenant\UpdateClassSessionRequest;
use App\Models\ClassBooking;
use App\Models\ClassSession;
use App\Models\GymClass;
use App\Models\Member;
use App\Models\User;
use App\Support\AuditLogger;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class ClassSessionController extends Controller
{
    public function store(StoreClassSessionRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $gymClass = GymClass::findOrFail($data['gym_class_id']);
        $startsAt = Carbon::parse($data['starts_at']);

        $session = ClassSession::create([
            'gym_class_id' => $gymClass->id,
            'trainer_id' => $data['trainer_id'] ?? null,
            'room' => $data['room'] ?? null,
            'starts_at' => $startsAt,
            'ends_at' => $startsAt->copy()->addMinutes($gymClass->duration_minutes),
            'capacity' => $data['capacity'],
            'status' => ClassSessionStatus::Scheduled->value,
            'notes' => $data['notes'] ?? null,
        ]);

        AuditLogger::log('class_session.created', $session, [
            'class' => $gymClass->name,
            'starts_at' => $session->starts_at->toIso8601String(),
            'capacity' => $session->capacity,
        ], TenantContext::get());

        return back()->with('success', 'Sesion programada.');
    }

    public function show(Request $request, ClassSession $session): Response
    {
        $this->authorize('view', $session);

        $session->load([
            'gymClass',
            'trainer',
            'bookings' => fn ($query) => $query->with(['member', 'bookedBy'])->orderBy('booked_at'),
        ]);

        $canBook = $request->user()->can('book', $session);

        $members = $canBook
            ? Member::query()
                ->where('status', 'active')
                ->whereHas('memberships', fn ($query) => $query
                    ->where('status', '!=', 'cancelled')
                    ->whereDate('ends_on', '>=', now()->toDateString()))
                ->orderBy('last_name')
                ->orderBy('first_name')
                ->get()
                ->map(fn (Member $member) => [
                    'id' => $member->id,
                    'full_name' => $member->fullName(),
                    'document_number' => $member->document_number,
                ])
            : [];

        return Inertia::render('tenant/classes/session', [
            'session' => $this->sessionDetail($session),
            'bookings' => $session->bookings->map(fn (ClassBooking $booking) => $this->bookingData(
                $booking,
                $request->user(),
            )),
            'members' => $members,
            'booking_statuses' => array_map(
                fn (BookingStatus $status) => ['value' => $status->value, 'label' => $status->label()],
                [BookingStatus::Booked, BookingStatus::Attended, BookingStatus::NoShow],
            ),
            'session_statuses' => array_map(
                fn (ClassSessionStatus $status) => ['value' => $status->value, 'label' => $status->label()],
                ClassSessionStatus::cases(),
            ),
            'trainers' => $this->trainers(),
            'can_manage_classes' => $request->user()->can('update', $session),
            'can_book' => $canBook,
            'can_manage_attendance' => $request->user()->can('attendance', $session),
        ]);
    }

    public function update(UpdateClassSessionRequest $request, ClassSession $session): RedirectResponse
    {
        $data = $request->validated();
        $wasScheduled = $session->isScheduled();
        $startsAt = isset($data['starts_at']) ? Carbon::parse($data['starts_at']) : $session->starts_at;

        $session->update([
            'trainer_id' => $data['trainer_id'] ?? null,
            'room' => $data['room'] ?? null,
            'starts_at' => $startsAt,
            'ends_at' => $startsAt->copy()->addMinutes($session->gymClass->duration_minutes),
            'capacity' => $data['capacity'],
            'status' => $data['status'],
            'notes' => $data['notes'] ?? null,
        ]);

        if ($wasScheduled && $session->status === ClassSessionStatus::Cancelled) {
            $session->bookings()
                ->where('status', BookingStatus::Booked->value)
                ->update([
                    'status' => BookingStatus::Cancelled->value,
                    'cancelled_at' => now(),
                ]);
        }

        AuditLogger::log('class_session.updated', $session, [
            'starts_at' => $session->starts_at->toIso8601String(),
            'capacity' => $session->capacity,
            'status' => $session->status->value,
        ], TenantContext::get());

        return back()->with('success', 'Sesion actualizada.');
    }

    public function destroy(ClassSession $session): RedirectResponse
    {
        $this->authorize('delete', $session);

        if (! $session->isScheduled()) {
            return back()->with('error', 'Solo se pueden cancelar sesiones programadas.');
        }

        $session->update(['status' => ClassSessionStatus::Cancelled->value]);

        $session->bookings()
            ->where('status', BookingStatus::Booked->value)
            ->update([
                'status' => BookingStatus::Cancelled->value,
                'cancelled_at' => now(),
            ]);

        AuditLogger::log('class_session.cancelled', $session, [
            'starts_at' => $session->starts_at->toIso8601String(),
        ], TenantContext::get());

        return back()->with('success', 'Sesion cancelada.');
    }

    private function sessionDetail(ClassSession $session): array
    {
        return [
            'id' => $session->id,
            'date' => $session->starts_at->toDateString(),
            'starts_at' => $session->starts_at->toIso8601String(),
            'ends_at' => $session->ends_at->toIso8601String(),
            'gym_class' => [
                'id' => $session->gymClass?->id,
                'name' => $session->gymClass?->name,
                'description' => $session->gymClass?->description,
                'duration_minutes' => $session->gymClass?->duration_minutes,
            ],
            'trainer' => $session->trainer ? [
                'id' => $session->trainer->id,
                'name' => $session->trainer->name,
            ] : null,
            'room' => $session->room,
            'capacity' => $session->capacity,
            'booked_count' => $session->bookedCount(),
            'spots_left' => $session->spotsLeft(),
            'occupancy_percent' => $session->occupancyPercent(),
            'status' => $session->status->value,
            'status_label' => $session->status->label(),
            'notes' => $session->notes,
            'is_full' => $session->isFull(),
            'is_scheduled' => $session->isScheduled(),
        ];
    }

    private function bookingData(ClassBooking $booking, $actor): array
    {
        return [
            'id' => $booking->id,
            'status' => $booking->status->value,
            'status_label' => $booking->status->label(),
            'booked_at' => $booking->booked_at?->toIso8601String(),
            'cancelled_at' => $booking->cancelled_at?->toIso8601String(),
            'notes' => $booking->notes,
            'booked_by' => $booking->bookedBy?->name,
            'member' => [
                'id' => $booking->member?->id,
                'full_name' => $booking->member?->fullName(),
                'document_number' => $booking->member?->document_number,
            ],
            'can_update' => $actor->can('update', $booking),
            'can_cancel' => $actor->can('cancel', $booking),
        ];
    }

    private function trainers(): array
    {
        return User::query()
            ->whereIn('role', ['admin', 'manager', 'trainer'])
            ->orderBy('name')
            ->get()
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'role_label' => $user->role->label(),
            ])
            ->all();
    }
}
