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
use App\Support\MemberLookup;
use App\Support\TenantContext;
use Illuminate\Http\JsonResponse;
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
                        ->orWhere('document_number', 'like', "%{$search}%")
                        ->orWhere('access_code', 'like', "%{$search}%");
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

        $todayLatestByMember = $this->todayLatestByMember();

        $insideMemberIds = $todayLatestByMember
            ->filter(fn (AccessLog $log) => $log->direction === AccessDirection::In)
            ->keys()
            ->all();

        $insideMembers = Member::query()
            ->whereIn('id', $insideMemberIds)
            ->orderBy('first_name')
            ->orderBy('last_name')
            ->get(['id', 'first_name', 'last_name', 'document_number', 'access_code'])
            ->map(fn (Member $member) => [
                'id' => $member->id,
                'full_name' => $member->fullName(),
                'access_code' => $member->access_code,
                'document_number' => $member->document_number,
                'checked_in_at' => $todayLatestByMember->get($member->id)?->checked_in_at?->toIso8601String(),
            ])
            ->values();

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
                    'access_code' => $log->member?->access_code,
                    'document_number' => $log->member?->document_number,
                ],
                'class_name' => $log->session?->gymClass?->name,
                'registered_by' => $log->registeredBy?->name,
            ]),
            'inside_members' => $insideMembers,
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
                'inside_count' => count($insideMemberIds),
                'last_entry' => $lastEntry?->checked_in_at?->toIso8601String(),
            ],
            'can_manage_access' => $request->user()->can('create', AccessLog::class),
            'can_view_classes' => $request->user()->role->canViewClasses()
                && (TenantContext::get()?->hasModule('classes') ?? false),
        ]);
    }

    public function history(Request $request): Response
    {
        $this->authorize('viewAny', AccessLog::class);

        $search = trim($request->string('search')->toString());
        $from = $request->string('from')->toString();
        $to = $request->string('to')->toString();
        $direction = $request->string('direction')->toString();
        $result = $request->string('result')->toString();

        $logs = AccessLog::query()
            ->with(['member', 'session.gymClass', 'registeredBy'])
            ->when($from !== '', fn ($query) => $query->whereDate('checked_in_at', '>=', $from))
            ->when($to !== '', fn ($query) => $query->whereDate('checked_in_at', '<=', $to))
            ->when($direction !== '', fn ($query) => $query->where('direction', $direction))
            ->when($result === 'granted', fn ($query) => $query->where('granted', true))
            ->when($result === 'denied', fn ($query) => $query->where('granted', false))
            ->when($search !== '', function ($query) use ($search) {
                $query->whereHas('member', function ($q) use ($search) {
                    $q->where('first_name', 'like', "%{$search}%")
                        ->orWhere('last_name', 'like', "%{$search}%")
                        ->orWhere('document_number', 'like', "%{$search}%")
                        ->orWhere('access_code', 'like', "%{$search}%");
                });
            })
            ->orderByDesc('checked_in_at')
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('tenant/access/history', [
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
                    'access_code' => $log->member?->access_code,
                    'document_number' => $log->member?->document_number,
                ],
                'class_name' => $log->session?->gymClass?->name,
                'registered_by' => $log->registeredBy?->name,
            ]),
            'filters' => [
                'search' => $search,
                'from' => $from,
                'to' => $to,
                'direction' => $direction,
                'result' => $result,
            ],
        ]);
    }

    public function lookup(Request $request): JsonResponse
    {
        $this->authorize('viewAny', AccessLog::class);

        $term = $request->string('q')->toString();
        $members = MemberLookup::search($term, 8);

        if ($members->isEmpty()) {
            return response()->json(['query' => $term, 'results' => []]);
        }

        $latest = $this->todayLatestByMember($members->pluck('id')->all());

        return response()->json([
            'query' => $term,
            'results' => $members->map(function (Member $member) use ($latest) {
                $log = $latest->get($member->id);

                return [
                    ...MemberLookup::present($member),
                    'is_inside' => $log?->direction === AccessDirection::In,
                    'last_check_in' => $log?->checked_in_at?->toIso8601String(),
                ];
            })->values(),
        ]);
    }

    public function store(StoreAccessLogRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $member = $this->resolveMember($data);

        if (! $member) {
            return back()->withErrors([
                'code' => 'No se encontró ningún cliente con ese código QR o documento.',
            ]);
        }

        $direction = $data['direction'] === 'auto'
            ? $this->inferDirection($member)
            : AccessDirection::from($data['direction']);

        $membership = $member->currentMembership();

        $granted = true;
        $reason = null;

        if ($direction === AccessDirection::In) {
            if (! $member->isActive()) {
                $granted = false;
                $reason = $member->status->value === 'frozen' ? 'Acceso bloqueado' : 'Cliente inactivo';
            } elseif (! $membership) {
                $granted = false;
                $reason = 'Sin membresía vigente';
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
            return back()->with('error', "Ingreso denegado ({$member->fullName()}): {$reason}.");
        }

        $label = $direction === AccessDirection::In ? 'Entrada' : 'Salida';

        return back()->with('success', "{$label} registrada para {$member->fullName()}.");
    }

    private function resolveMember(array $data): ?Member
    {
        if (! empty($data['member_id'])) {
            return Member::find($data['member_id']);
        }

        $raw = trim((string) ($data['code'] ?? ''));

        if ($raw === '') {
            return null;
        }

        $cleaned = MemberLookup::normalize($raw);
        $paddedCode = ctype_digit($cleaned) ? str_pad($cleaned, 3, '0', STR_PAD_LEFT) : $cleaned;

        return Member::query()
            ->where(fn ($query) => $query
                ->where('access_code', $cleaned)
                ->orWhere('access_code', $paddedCode)
                ->orWhere('document_number', $cleaned)
                ->orWhere('id', $cleaned))
            ->first();
    }

    private function todayLatestByMember(?array $memberIds = null)
    {
        return AccessLog::query()
            ->whereBetween('checked_in_at', [now()->startOfDay()->toDateTimeString(), now()->endOfDay()->toDateTimeString()])
            ->where('granted', true)
            ->when($memberIds !== null, fn ($query) => $query->whereIn('member_id', $memberIds))
            ->orderByDesc('checked_in_at')
            ->get()
            ->unique('member_id')
            ->keyBy('member_id');
    }

    private function inferDirection(Member $member): AccessDirection
    {
        $lastToday = AccessLog::query()
            ->where('member_id', $member->id)
            ->where('granted', true)
            ->whereBetween('checked_in_at', [now()->startOfDay()->toDateTimeString(), now()->endOfDay()->toDateTimeString()])
            ->latest('checked_in_at')
            ->first();

        if ($lastToday && $lastToday->direction === AccessDirection::In) {
            return AccessDirection::Out;
        }

        return AccessDirection::In;
    }
}
