<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\PaymentMethod;
use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\PosSale;
use App\Models\PosSaleItem;
use App\Support\TenantContext;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\URL;

class ReceiptController extends Controller
{
    public function invoice(Request $request, Invoice $invoice): Response
    {
        $this->authorize('view', $invoice);

        return $this->renderInvoicePdf($request, $invoice);
    }

    public function publicInvoice(Request $request, Invoice $invoice): Response
    {
        return $this->renderInvoicePdf($request, $invoice);
    }

    public function posSale(Request $request, PosSale $sale): Response
    {
        $this->authorize('viewAny', Invoice::class);

        return $this->renderPosSalePdf($request, $sale);
    }

    public function publicPosSale(Request $request, PosSale $sale): Response
    {
        return $this->renderPosSalePdf($request, $sale);
    }

    public function signedLinks(Request $request, string $type, string $id): JsonResponse
    {
        $this->authorize('viewAny', Invoice::class);

        if ($type === 'invoice') {
            $invoice = Invoice::findOrFail($id);
            $this->authorize('view', $invoice);

            return response()->json([
                'ticket' => URL::signedRoute('tenant.public-receipts.invoice', [
                    'invoice' => $invoice->id,
                    'format' => 'ticket',
                ]),
                'a4' => URL::signedRoute('tenant.public-receipts.invoice', [
                    'invoice' => $invoice->id,
                    'format' => 'a4',
                ]),
            ]);
        }

        if ($type === 'pos') {
            $sale = PosSale::findOrFail($id);

            return response()->json([
                'ticket' => URL::signedRoute('tenant.public-receipts.pos', [
                    'sale' => $sale->id,
                    'format' => 'ticket',
                ]),
                'a4' => URL::signedRoute('tenant.public-receipts.pos', [
                    'sale' => $sale->id,
                    'format' => 'a4',
                ]),
            ]);
        }

        abort(404);
    }

    private function renderInvoicePdf(Request $request, Invoice $invoice): Response
    {
        $invoice->load([
            'member',
            'membership.plan',
            'payments' => fn ($query) => $query->with('user')->orderBy('paid_at'),
        ]);

        $paidCents = (int) $invoice->payments->sum('amount_cents');
        $balanceCents = max(0, $invoice->amount_cents - $paidCents);
        $status = $invoice->effectiveStatus();

        $payments = $invoice->payments->map(fn (Payment $payment) => [
            'label' => $payment->method->label(),
            'amount_cents' => $payment->amount_cents,
            'reference' => $payment->reference,
        ])->values()->all();

        $validity = $invoice->membership
            ? $invoice->membership->starts_on->format('d/m/Y').' al '.$invoice->membership->ends_on->format('d/m/Y')
            : null;

        return $this->renderPdf($request, [
            'type' => 'Suscripcion',
            'number' => $invoice->number,
            'issued_at' => $invoice->issue_date->format('d/m/Y'),
            'status_label' => $status->label(),
            'is_paid' => $balanceCents === 0,
            'customer_name' => $invoice->member?->fullName() ?? 'Cliente',
            'customer_document' => $invoice->member?->document_number,
            'customer_code' => $invoice->member?->access_code,
            'customer_phone' => $invoice->member?->phone,
            'cashier' => $invoice->payments->last()?->user?->name ?? 'Recepcion',
            'validity' => $validity,
            'notes' => $invoice->notes,
            'items' => [
                [
                    'name' => $invoice->concept,
                    'quantity' => 1,
                    'unit_price_cents' => $invoice->amount_cents,
                    'subtotal_cents' => $invoice->amount_cents,
                ],
            ],
            'total_cents' => $invoice->amount_cents,
            'paid_cents' => $paidCents,
            'balance_cents' => $balanceCents,
            'payments' => $payments,
        ]);
    }

    private function renderPosSalePdf(Request $request, PosSale $sale): Response
    {
        $sale->load(['member', 'user', 'items']);

        $payments = is_array($sale->payment_breakdown) && count($sale->payment_breakdown) > 0
            ? collect($sale->payment_breakdown)->map(fn (array $part) => [
                'label' => $part['label'] ?? (PaymentMethod::tryFrom((string) ($part['method'] ?? ''))?->label() ?? 'Otro'),
                'amount_cents' => (int) ($part['amount_cents'] ?? 0),
                'reference' => null,
            ])->values()->all()
            : [
                [
                    'label' => PaymentMethod::tryFrom($sale->payment_method)?->label() ?? ucfirst($sale->payment_method),
                    'amount_cents' => $sale->total_cents,
                    'reference' => $sale->reference,
                ],
            ];

        return $this->renderPdf($request, [
            'type' => 'Venta POS',
            'number' => $sale->number,
            'issued_at' => $sale->sold_at?->format('d/m/Y H:i') ?? now()->format('d/m/Y H:i'),
            'status_label' => 'Pagado',
            'is_paid' => true,
            'customer_name' => $sale->member?->fullName() ?? 'Cliente de paso',
            'customer_document' => $sale->member?->document_number,
            'customer_code' => $sale->member?->access_code,
            'customer_phone' => $sale->member?->phone,
            'cashier' => $sale->user?->name ?? 'Recepcion',
            'validity' => null,
            'notes' => $sale->notes,
            'items' => $sale->items->map(fn (PosSaleItem $item) => [
                'name' => $item->product_name,
                'quantity' => $item->quantity,
                'unit_price_cents' => $item->unit_price_cents,
                'subtotal_cents' => $item->subtotal_cents,
            ])->values()->all(),
            'total_cents' => $sale->total_cents,
            'paid_cents' => $sale->total_cents,
            'balance_cents' => 0,
            'payments' => $payments,
        ]);
    }

    private function renderPdf(Request $request, array $receipt): Response
    {
        $format = $request->string('format')->toString() === 'a4' ? 'a4' : 'ticket';
        $tenant = TenantContext::get();

        $viewName = $format === 'a4' ? 'receipts.a4' : 'receipts.ticket';
        $filename = 'boleta-'.$receipt['number'].'-'.$format.'.pdf';

        $pdf = Pdf::loadView($viewName, [
            'tenant' => $tenant,
            'receipt' => $receipt,
            'formatMoney' => fn (int $cents) => 'S/ '.number_format($cents / 100, 2, '.', ','),
        ]);

        if ($format === 'a4') {
            $pdf->setPaper('a4', 'portrait');
        } else {
            $extraLines = count($receipt['items']) * 36
                + count($receipt['payments']) * 22
                + ($receipt['notes'] ? 42 : 0)
                + ($receipt['validity'] ? 22 : 0);
            $heightPt = max(460, 410 + $extraLines);
            $pdf->setPaper([0, 0, 226.77, $heightPt], 'portrait');
        }

        if ($request->boolean('download')) {
            return $pdf->download($filename);
        }

        return $pdf->stream($filename);
    }
}
