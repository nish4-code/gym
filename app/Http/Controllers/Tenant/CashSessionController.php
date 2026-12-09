<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\CashMovementType;
use App\Enums\CashSessionStatus;
use App\Enums\PaymentMethod;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\CloseCashSessionRequest;
use App\Http\Requests\Tenant\OpenCashSessionRequest;
use App\Http\Requests\Tenant\StoreCashMovementRequest;
use App\Models\CashMovement;
use App\Models\CashSession;
use App\Support\AuditLogger;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CashSessionController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', CashSession::class);

        $current = CashSession::where('status', CashSessionStatus::Open->value)
            ->with([
                'openedBy',
                'movements' => fn ($query) => $query->with('createdBy')->latest(),
            ])
            ->latest('opened_at')
            ->first();

        $history = CashSession::where('status', CashSessionStatus::Closed->value)
            ->with('closedBy')
            ->orderByDesc('closed_at')
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('tenant/cash/index', [
            'session' => $current ? $this->sessionData($current) : null,
            'history' => $history->through(fn (CashSession $session) => $this->closedData($session)),
            'movement_types' => array_map(
                fn (CashMovementType $type) => ['value' => $type->value, 'label' => $type->label()],
                CashMovementType::cases(),
            ),
            'can_manage_cash' => $request->user()->role->canManageCash(),
            'can_close_cash' => $request->user()->role->canCloseCash(),
        ]);
    }

    public function open(OpenCashSessionRequest $request): RedirectResponse
    {
        $data = $request->validated();

        $session = CashSession::create([
            'status' => CashSessionStatus::Open->value,
            'opened_at' => now(),
            'opening_cents' => $data['opening_cents'],
            'notes' => $data['notes'] ?? null,
            'opened_by' => $request->user()->id,
        ]);

        AuditLogger::log('cash.opened', $session, [
            'opening_cents' => $session->opening_cents,
        ], TenantContext::get());

        return back()->with('success', 'Caja abierta.');
    }

    public function storeMovement(StoreCashMovementRequest $request): RedirectResponse
    {
        $session = CashSession::where('status', CashSessionStatus::Open->value)->latest('opened_at')->first();

        if (! $session) {
            return back()->with('error', 'No hay una caja abierta.');
        }

        $this->authorize('update', $session);

        $data = $request->validated();

        $movement = CashMovement::create([
            'cash_session_id' => $session->id,
            'type' => $data['type'],
            'method' => PaymentMethod::Cash->value,
            'concept' => $data['concept'],
            'amount_cents' => $data['amount_cents'],
            'created_by' => $request->user()->id,
        ]);

        AuditLogger::log('cash.movement_created', $movement, [
            'cash_session_id' => $session->id,
            'type' => $movement->type->value,
            'concept' => $movement->concept,
            'amount_cents' => $movement->amount_cents,
        ], TenantContext::get());

        return back()->with('success', 'Movimiento registrado.');
    }

    public function close(CloseCashSessionRequest $request, CashSession $cashSession): RedirectResponse
    {
        if (! $cashSession->isOpen()) {
            return back()->with('error', 'La caja ya está cerrada.');
        }

        $expected = $cashSession->expectedCents();
        $counted = (int) $request->validated()['counted_cents'];

        $cashSession->update([
            'status' => CashSessionStatus::Closed->value,
            'closed_at' => now(),
            'counted_cents' => $counted,
            'expected_cents' => $expected,
            'difference_cents' => $counted - $expected,
            'notes' => $request->validated()['notes'] ?? $cashSession->notes,
            'closed_by' => $request->user()->id,
        ]);

        AuditLogger::log('cash.closed', $cashSession, [
            'opening_cents' => $cashSession->opening_cents,
            'expected_cents' => $expected,
            'counted_cents' => $counted,
            'difference_cents' => $cashSession->difference_cents,
        ], TenantContext::get());

        return back()->with('success', 'Caja cerrada.');
    }

    private function sessionData(CashSession $session): array
    {
        $income = $session->incomeCents();
        $expense = $session->expenseCents();

        return [
            'id' => $session->id,
            'opened_at' => $session->opened_at?->toIso8601String(),
            'opening_cents' => $session->opening_cents,
            'income_cents' => $income,
            'expense_cents' => $expense,
            'expected_cents' => $session->opening_cents + $income - $expense,
            'notes' => $session->notes,
            'opened_by' => $session->openedBy?->name,
            'movements' => $session->movements->map(fn (CashMovement $movement) => [
                'id' => $movement->id,
                'type' => $movement->type->value,
                'type_label' => $movement->type->label(),
                'method' => $movement->method->value,
                'method_label' => $movement->method->label(),
                'concept' => $movement->concept,
                'amount_cents' => $movement->amount_cents,
                'created_at' => $movement->created_at?->toIso8601String(),
                'user_name' => $movement->createdBy?->name,
            ]),
        ];
    }

    private function closedData(CashSession $session): array
    {
        return [
            'id' => $session->id,
            'opened_at' => $session->opened_at?->toIso8601String(),
            'closed_at' => $session->closed_at?->toIso8601String(),
            'opening_cents' => $session->opening_cents,
            'counted_cents' => $session->counted_cents,
            'expected_cents' => $session->expected_cents,
            'difference_cents' => $session->difference_cents,
            'notes' => $session->notes,
            'closed_by' => $session->closedBy?->name,
        ];
    }
}
