<?php

namespace App\Http\Controllers\Portal;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class InvoiceController extends Controller
{
    public function index(Request $request): Response
    {
        $member = $request->user('member');

        $invoices = $member->invoices()
            ->withSum('payments', 'amount_cents')
            ->latest('issue_date')
            ->get()
            ->map(fn (Invoice $invoice) => $this->invoiceData($invoice));

        return Inertia::render('portal/invoices', [
            'invoices' => $invoices,
            'stats' => [
                'total' => $invoices->count(),
                'pending' => $invoices->whereIn('status', ['pending', 'overdue'])->count(),
                'pending_cents' => $invoices
                    ->whereIn('status', ['pending', 'overdue'])
                    ->sum('balance_cents'),
                'paid_cents' => $invoices->where('status', 'paid')->sum('paid_cents'),
            ],
        ]);
    }

    private function invoiceData(Invoice $invoice): array
    {
        $status = $invoice->effectiveStatus();
        $paid = (int) ($invoice->payments_sum_amount_cents ?? 0);

        return [
            'id' => $invoice->id,
            'number' => $invoice->number,
            'concept' => $invoice->concept,
            'amount_cents' => $invoice->amount_cents,
            'paid_cents' => $paid,
            'balance_cents' => max(0, $invoice->amount_cents - $paid),
            'status' => $status->value,
            'status_label' => $status->label(),
            'issue_date' => $invoice->issue_date->toDateString(),
            'due_date' => $invoice->due_date->toDateString(),
        ];
    }
}
