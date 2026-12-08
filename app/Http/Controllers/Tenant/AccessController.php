<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\AccessDirection;
use App\Enums\AccessMethod;
use App\Enums\ClassSessionStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\StoreAccessLogRequest;
use App\Models\AccessLog;
use App\Models\ClassSession;
use App\Models\Member;
use App\Support\AuditLogger;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class AccessController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', AccessLog::class);

        $date = $request->date('date') ?? now();
        $day = Carbon::parse($date)->startOfDay();
        $search = $request->string('search')->toString();

        $logs = AccessLog::query()
            ->with(['member', 'session.gymClass', 'registeredBy'])
            ->whereBetween('checked_in_at', [$day->toDateTimeString(), $day->copy()->endOfDay()->toDateTimeString()])
            ->when($search, function ($query) use ($search) {
                $query->whereHas('member', function ($query) use ($search) {
                    $query->where('first_name', 'like', "%{$search}%")
                        ->orWhere('last_name', 'like', "%{$search}%")
                        ->orWhere('document_number', 'like', "%{$search}%");
                });
            })
            ->orderByDesc('checked_in_at')
            ->paginate(15)
            ->withQueryString();

        $dayQuery = AccessLog::query()
            ->whereBetween('checked_in_at', [$day->toDateTimeString(), $day->copy()->endOfDay()->toDateTimeString()]);

        $granted = (clone $dayQuery)->where('granted', true)->count();
        $denied = (clone $dayQuery)->where('granted', false)->count();
        $lastEntry = (clone $dayQuery)
            ->where('direction', AccessDirection::In->value)
            ->where('granted', true)
            ->latest('checked_in_at')
            ->first();

        $members = Member::query()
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
            ]);

        $sessions = TenantContext::get()?->hasModule('classes')
            ? ClassSession::query()
                ->with('gymClass')
                ->whereBetween('starts_at', [$day->toDateTimeString(), $day->copy()->endOfDay()->toDateTimeString()])
                ->where('status', ClassSessionStatus::Scheduled->value)
                ->orderBy('starts_at')
                ->get()
                ->map(fn (ClassSession $session) => [
                    'id' => $session->id,
                    'label' => $session->gymClass?->name,
                    'starts_at' => $session->starts_at->toIso8601String(),
                ])
            : collect();

        return Inertia::render('tenant/access/index', [
            'logs' => $logs->through(fn (AccessLog $log) => [
                'id' => $log->id,
                'checked_in_at' => $log->checked_in_at?->toIso8601String(),
                'direction' => $log->direction->value,
                'direction_label' => $log->direction->label(),
                'method' => $log->method->value,
                'method_label' => $log->method->label(),
                'granted' => $log->granted,
                'reason' => $log->reason,
                'notes' => $log->notes,
                'member' => [
                    'id' => $log->member?->id,
                    'full_name' => $log->member?->fullName(),
                    'document_number' => $log->member?->document_number,
                ],
                'class_name' => $log->session?->gymClass?->name,
                'registered_by' => $log->registeredBy?->name,
            ]),
            'members' => $members,
            'sessions' => $sessions,
            'filters' => [
                'date' => $day->toDateString(),
                'search' => $search,
            ],
            'directions' => array_map(
                fn (AccessDirection $direction) => ['value' => $direction->value, 'label' => $direction->label()],
                AccessDirection::cases(),
            ),
            'methods' => array_map(
                fn (AccessMethod $method) => ['value' => $method->value, 'label' => $method->label()],
                AccessMethod::cases(),
            ),
            'stats' => [
                'granted' => $granted,
                'denied' => $denied,
                'total' => $granted + $denied,
                'unique_members' => (clone $dayQuery)->distinct()->count('member_id'),
                'last_entry' => $lastEntry?->checked_in_at?->toIso8601String(),
            ],
            'can_manage_access' => $request->user()->can('create', AccessLog::class),
            'can_view_classes' => $request->user()->role->canViewClasses()
                && (TenantContext::get()?->hasModule('classes') ?? false),
        ]);
    }

    public function store(StoreAccessLogRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $member = Member::findOrFail($data['member_id']);
        $direction = AccessDirection::from($data['direction']);
        $membership = $member->currentMembership();

        $granted = true;
        $reason = null;

        if ($direction === AccessDirection::In) {
            if (! $member->isActive()) {
                $granted = false;
                $reason = 'Socio inactivo';
            } elseif (! $membership) {
                $granted = false;
                $reason = 'Sin membresia vigente';
            }
        }

        $log = AccessLog::create([
            'member_id' => $member->id,
            'class_session_id' => $data['class_session_id'] ?? null,
            'registered_by' => $request->user()->id,
            'direction' => $direction->value,
            'method' => $data['method'],
            'granted' => $granted,
            'reason' => $reason,
            'notes' => $data['notes'] ?? null,
            'checked_in_at' => now(),
        ]);

        AuditLogger::log('access.registered', $log, [
            'member' => $member->fullName(),
            'direction' => $direction->value,
            'granted' => $granted,
            'reason' => $reason,
        ], TenantContext::get());

        if (! $granted) {
            return back()->with('error', "Acceso denegado: {$reason}.");
        }

        $label = $direction === AccessDirection::In ? 'Entrada' : 'Salida';

        return back()->with('success', "{$label} registrada para {$member->fullName()}.");
    }
}
