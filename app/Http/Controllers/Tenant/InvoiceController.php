<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\InvoiceStatus;
use App\Enums\PaymentMethod;
use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Payment;
use App\Support\AuditLogger;
use App\Support\IncomeSummary;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class InvoiceController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Invoice::class);

        $search = $request->string('search')->toString();
        $status = $request->string('status')->toString();
        $memberId = $request->string('member_id')->toString();
        $today = now()->toDateString();

        $invoices = Invoice::query()
            ->with(['member', 'membership.plan', 'payments'])
            ->withSum('payments', 'amount_cents')
            ->when($memberId, fn ($query) => $query->where('member_id', $memberId))
            ->when($search, function ($query) use ($search) {
                $query->where(function ($query) use ($search) {
                    $query->where('number', 'like', "%{$search}%")
                        ->orWhere('concept', 'like', "%{$search}%")
                        ->orWhereHas('member', function ($query) use ($search) {
                            $query->where('first_name', 'like', "%{$search}%")
                                ->orWhere('last_name', 'like', "%{$search}%")
                                ->orWhere('document_number', 'like', "%{$search}%");
                        });
                });
            })
            ->when($status, function ($query) use ($status, $today) {
                if ($status === InvoiceStatus::Overdue->value) {
                    $query->whereNotIn('status', [InvoiceStatus::Paid->value, InvoiceStatus::Cancelled->value])
                        ->whereDate('due_date', '<', $today);
                } elseif ($status === InvoiceStatus::Pending->value) {
                    $query->where('status', InvoiceStatus::Pending->value)
                        ->whereDate('due_date', '>=', $today);
                } else {
                    $query->where('status', $status);
                }
            })
            ->orderByDesc('issue_date')
            ->orderByDesc('created_at')
            ->paginate(15)
            ->withQueryString();

        $pending = Invoice::query()
            ->whereNotIn('status', [InvoiceStatus::Paid->value, InvoiceStatus::Cancelled->value])
            ->whereDate('due_date', '>=', $today);
        $overdue = Invoice::query()
            ->whereNotIn('status', [InvoiceStatus::Paid->value, InvoiceStatus::Cancelled->value])
            ->whereDate('due_date', '<', $today);

        $selectedMember = $memberId ? Member::find($memberId) : null;

        return Inertia::render('tenant/invoices/index', [
            'invoices' => $invoices->through(fn (Invoice $invoice) => $this->summary($invoice, $request->user())),
            'filters' => [
                'search' => $search,
                'status' => $status,
                'member_id' => $memberId,
                'member_name' => $selectedMember?->fullName(),
            ],
            'statuses' => $this->statusOptions(),
            'methods' => $this->methodOptions(),
            'stats' => [
                'pending_cents' => (int) $pending->sum('amount_cents'),
                'pending_count' => $pending->count(),
                'overdue_cents' => (int) $overdue->sum('amount_cents'),
                'overdue_count' => $overdue->count(),
                'collected_cents' => (int) Payment::where('paid_at', '>=', now()->startOfMonth())->sum('amount_cents'),
                'total' => Invoice::count(),
            ],
            'income_summary' => IncomeSummary::current(),
            'can_manage' => $request->user()->can('create', Invoice::class),
            'can_manage_cash' => $request->user()->role->canManageCash(),
        ]);
    }

    public function show(Request $request, Invoice $invoice): Response
    {
        $this->authorize('view', $invoice);

        $invoice->load([
            'member',
            'membership.plan',
            'payments' => fn ($query) => $query->with('user')->orderByDesc('paid_at'),
        ]);

        return Inertia::render('tenant/invoices/show', [
            'invoice' => $this->detail($invoice),
            'payments' => $invoice->payments->map(fn (Payment $payment) => [
                'id' => $payment->id,
                'amount_cents' => $payment->amount_cents,
                'method' => $payment->method->value,
                'method_label' => $payment->method->label(),
                'reference' => $payment->reference,
                'notes' => $payment->notes,
                'paid_at' => $payment->paid_at?->toIso8601String(),
                'user_name' => $payment->user?->name,
            ]),
            'methods' => $this->methodOptions(),
            'can_manage' => $request->user()->can('update', $invoice),
            'can_cancel' => $request->user()->can('cancel', $invoice),
        ]);
    }

    public function remind(Invoice $invoice): RedirectResponse
    {
        $this->authorize('update', $invoice);

        if (! $invoice->isPayable()) {
            return back()->with('error', 'Este recibo ya no admite recordatorios.');
        }

        $invoice->update(['reminder_sent_at' => now()]);

        AuditLogger::log('invoice.reminder_sent', $invoice, [
            'number' => $invoice->number,
            'amount_cents' => $invoice->amount_cents,
        ], TenantContext::get());

        return back()->with('success', 'Recordatorio registrado.');
    }

    public function cancel(Invoice $invoice): RedirectResponse
    {
        $this->authorize('cancel', $invoice);

        if (! $invoice->isPayable()) {
            return back()->with('error', 'Este recibo ya no puede anularse.');
        }

        if ($invoice->payments()->exists()) {
            return back()->with('error', 'No se puede anular un recibo con pagos registrados.');
        }

        $invoice->update([
            'status' => InvoiceStatus::Cancelled->value,
            'cancelled_at' => now(),
        ]);

        AuditLogger::log('invoice.cancelled', $invoice, [
            'number' => $invoice->number,
            'amount_cents' => $invoice->amount_cents,
        ], TenantContext::get());

        return back()->with('success', 'Recibo anulado.');
    }

    private function summary(Invoice $invoice, $actor): array
    {
        $paid = (int) ($invoice->payments_sum_amount_cents ?? 0);
        $status = $invoice->effectiveStatus();

        return [
            'id' => $invoice->id,
            'number' => $invoice->number,
            'concept' => $invoice->concept,
            'amount_cents' => $invoice->amount_cents,
            'paid_cents' => $paid,
            'balance_cents' => max(0, $invoice->amount_cents - $paid),
            'issue_date' => $invoice->issue_date->toDateString(),
            'due_date' => $invoice->due_date->toDateString(),
            'status' => $status->value,
            'status_label' => $status->label(),
            'reminder_sent_at' => $invoice->reminder_sent_at?->toIso8601String(),
            'member' => [
                'id' => $invoice->member?->id,
                'full_name' => $invoice->member?->fullName(),
                'document_number' => $invoice->member?->document_number,
                'phone' => $invoice->member?->phone,
            ],
            'membership' => $invoice->membership ? [
                'plan_name' => $invoice->membership->plan?->name,
                'starts_on' => $invoice->membership->starts_on->toDateString(),
                'ends_on' => $invoice->membership->ends_on->toDateString(),
            ] : null,
            'payments_summary' => $invoice->relationLoaded('payments')
                ? $invoice->payments->map(fn (Payment $payment) => [
                    'method_label' => $payment->method->label(),
                    'amount_cents' => $payment->amount_cents,
                ])->values()->all()
                : [],
            'can_view' => $actor->can('view', $invoice),
        ];
    }

    private function detail(Invoice $invoice): array
    {
        $paid = (int) $invoice->payments->sum('amount_cents');
        $status = $invoice->effectiveStatus();

        return [
            'id' => $invoice->id,
            'number' => $invoice->number,
            'concept' => $invoice->concept,
            'amount_cents' => $invoice->amount_cents,
            'paid_cents' => $paid,
            'balance_cents' => max(0, $invoice->amount_cents - $paid),
            'issue_date' => $invoice->issue_date->toDateString(),
            'due_date' => $invoice->due_date->toDateString(),
            'status' => $status->value,
            'status_label' => $status->label(),
            'notes' => $invoice->notes,
            'reminder_sent_at' => $invoice->reminder_sent_at?->toIso8601String(),
            'paid_at' => $invoice->paid_at?->toIso8601String(),
            'cancelled_at' => $invoice->cancelled_at?->toIso8601String(),
            'is_payable' => $invoice->isPayable(),
            'member' => [
                'id' => $invoice->member?->id,
                'full_name' => $invoice->member?->fullName(),
                'document_number' => $invoice->member?->document_number,
                'email' => $invoice->member?->email,
                'phone' => $invoice->member?->phone,
            ],
            'membership' => $invoice->membership ? [
                'id' => $invoice->membership->id,
                'plan_name' => $invoice->membership->plan?->name,
                'starts_on' => $invoice->membership->starts_on->toDateString(),
                'ends_on' => $invoice->membership->ends_on->toDateString(),
            ] : null,
        ];
    }

    private function statusOptions(): array
    {
        return array_map(
            fn (InvoiceStatus $status) => ['value' => $status->value, 'label' => $status->label()],
            InvoiceStatus::cases(),
        );
    }

    private function methodOptions(): array
    {
        return array_map(
            fn (PaymentMethod $method) => ['value' => $method->value, 'label' => $method->label()],
            PaymentMethod::cases(),
        );
    }
}
