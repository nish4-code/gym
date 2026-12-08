<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\ClassSessionStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\StoreGymClassRequest;
use App\Http\Requests\Tenant\UpdateGymClassRequest;
use App\Models\ClassBooking;
use App\Models\ClassSession;
use App\Models\GymClass;
use App\Models\User;
use App\Support\AuditLogger;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class GymClassController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', GymClass::class);

        $date = $request->date('date') ?? now();
        $from = Carbon::parse($date)->startOfDay();
        $to = $from->copy()->addDays(6);
        $gymClassId = $request->string('gym_class_id')->toString();
        $trainerId = $request->string('trainer_id')->toString();

        $sessions = ClassSession::query()
            ->with(['gymClass', 'trainer'])
            ->withCount(['activeBookings as active_bookings_count'])
            ->between($from->toDateString(), $to->toDateString())
            ->when($gymClassId, fn ($query) => $query->where('gym_class_id', $gymClassId))
            ->when($trainerId, fn ($query) => $query->where('trainer_id', $trainerId))
            ->orderBy('starts_at')
            ->get();

        $classes = GymClass::query()
            ->withCount('sessions')
            ->orderBy('name')
            ->get();

        $todaySessions = ClassSession::query()
            ->whereBetween('starts_at', [
                now()->startOfDay()->toDateTimeString(),
                now()->endOfDay()->toDateTimeString(),
            ])
            ->where('status', ClassSessionStatus::Scheduled->value)
            ->get();

        $todayBookings = ClassBooking::query()
            ->whereIn('status', ['booked', 'attended'])
            ->whereHas('session', fn ($query) => $query->whereBetween('starts_at', [
                now()->startOfDay()->toDateTimeString(),
                now()->endOfDay()->toDateTimeString(),
            ]))
            ->count();

        $todayCapacity = (int) $todaySessions->sum('capacity');
        $todayReserved = (int) $todaySessions->sum(fn (ClassSession $session) => $session->bookedCount());

        $trainers = User::query()
            ->whereIn('role', ['admin', 'manager', 'trainer'])
            ->orderBy('name')
            ->get()
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'role_label' => $user->role->label(),
            ]);

        return Inertia::render('tenant/classes/index', [
            'sessions' => $sessions->map(fn (ClassSession $session) => $this->sessionSummary($session)),
            'classes' => $classes->map(fn (GymClass $gymClass) => $this->classSummary($gymClass)),
            'trainers' => $trainers,
            'filters' => [
                'date' => $from->toDateString(),
                'week_ends_on' => $to->toDateString(),
                'gym_class_id' => $gymClassId,
                'trainer_id' => $trainerId,
            ],
            'statuses' => array_map(
                fn (ClassSessionStatus $status) => ['value' => $status->value, 'label' => $status->label()],
                ClassSessionStatus::cases(),
            ),
            'stats' => [
                'today_sessions' => $todaySessions->count(),
                'today_bookings' => $todayBookings,
                'today_capacity' => $todayCapacity,
                'occupancy' => $todayCapacity > 0 ? min(100, (int) round(($todayReserved / $todayCapacity) * 100)) : 0,
                'active_classes' => $classes->where('is_active', true)->count(),
                'week_sessions' => $sessions->count(),
            ],
            'can_manage_classes' => $request->user()->can('create', GymClass::class),
            'can_manage_bookings' => $request->user()->role->canManageBookings(),
            'can_manage_attendance' => $request->user()->role->canManageAttendance(),
            'can_view_access' => $request->user()->role->canViewAccess()
                && (TenantContext::get()?->hasModule('access') ?? false),
        ]);
    }

    public function store(StoreGymClassRequest $request): RedirectResponse
    {
        $data = $request->validated();

        $gymClass = GymClass::create([
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'duration_minutes' => $data['duration_minutes'],
            'capacity' => $data['capacity'],
            'is_active' => $data['is_active'] ?? true,
        ]);

        AuditLogger::log('class.created', $gymClass, [
            'name' => $gymClass->name,
            'duration_minutes' => $gymClass->duration_minutes,
            'capacity' => $gymClass->capacity,
        ], TenantContext::get());

        return back()->with('success', 'Clase creada.');
    }

    public function update(UpdateGymClassRequest $request, GymClass $gymClass): RedirectResponse
    {
        $data = $request->validated();

        $gymClass->update([
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'duration_minutes' => $data['duration_minutes'],
            'capacity' => $data['capacity'],
            'is_active' => $data['is_active'] ?? $gymClass->is_active,
        ]);

        AuditLogger::log('class.updated', $gymClass, [
            'name' => $gymClass->name,
            'duration_minutes' => $gymClass->duration_minutes,
            'capacity' => $gymClass->capacity,
            'is_active' => $gymClass->is_active,
        ], TenantContext::get());

        return back()->with('success', 'Clase actualizada.');
    }

    public function destroy(GymClass $gymClass): RedirectResponse
    {
        $this->authorize('delete', $gymClass);

        if ($gymClass->sessions()->exists()) {
            return back()->with('error', 'No se puede eliminar una clase con sesiones asociadas.');
        }

        AuditLogger::log('class.deleted', $gymClass, [
            'name' => $gymClass->name,
        ], TenantContext::get());

        $gymClass->delete();

        return back()->with('success', 'Clase eliminada.');
    }

    private function sessionSummary(ClassSession $session): array
    {
        return [
            'id' => $session->id,
            'date' => $session->starts_at->toDateString(),
            'starts_at' => $session->starts_at->toIso8601String(),
            'ends_at' => $session->ends_at->toIso8601String(),
            'gym_class' => [
                'id' => $session->gymClass?->id,
                'name' => $session->gymClass?->name,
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
            'is_full' => $session->isFull(),
            'is_scheduled' => $session->isScheduled(),
        ];
    }

    private function classSummary(GymClass $gymClass): array
    {
        return [
            'id' => $gymClass->id,
            'name' => $gymClass->name,
            'description' => $gymClass->description,
            'duration_minutes' => $gymClass->duration_minutes,
            'capacity' => $gymClass->capacity,
            'is_active' => $gymClass->is_active,
            'sessions_count' => $gymClass->sessions_count ?? 0,
        ];
    }
}
