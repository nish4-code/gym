<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\CashMovementType;
use App\Enums\CashSessionStatus;
use App\Enums\InvoiceStatus;
use App\Enums\PaymentMethod;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\StorePaymentRequest;
use App\Models\CashMovement;
use App\Models\CashSession;
use App\Models\Invoice;
use App\Models\Payment;
use App\Support\AuditLogger;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;

class PaymentController extends Controller
{
    public function store(StorePaymentRequest $request, Invoice $invoice): RedirectResponse
    {
        $data = $request->validated();
        $user = $request->user();

        $session = $data['method'] === PaymentMethod::Cash->value
            ? CashSession::where('status', CashSessionStatus::Open->value)->latest('opened_at')->first()
            : null;

        $payment = DB::transaction(function () use ($data, $invoice, $session, $user) {
            $paidBefore = (int) $invoice->payments()->sum('amount_cents');

            $payment = Payment::create([
                'invoice_id' => $invoice->id,
                'member_id' => $invoice->member_id,
                'cash_session_id' => $session?->id,
                'amount_cents' => $data['amount_cents'],
                'method' => $data['method'],
                'reference' => $data['reference'] ?? null,
                'notes' => $data['notes'] ?? null,
                'paid_at' => now(),
                'user_id' => $user->id,
            ]);

            if ($session) {
                CashMovement::create([
                    'cash_session_id' => $session->id,
                    'invoice_id' => $invoice->id,
                    'payment_id' => $payment->id,
                    'type' => CashMovementType::Income->value,
                    'method' => PaymentMethod::Cash->value,
                    'concept' => 'Cobro '.$invoice->number,
                    'amount_cents' => $payment->amount_cents,
                    'created_by' => $user->id,
                ]);
            }

            if ($paidBefore + $payment->amount_cents >= $invoice->amount_cents) {
                $invoice->update([
                    'status' => InvoiceStatus::Paid->value,
                    'paid_at' => now(),
                ]);
            }

            return $payment;
        });

        AuditLogger::log('payment.created', $payment, [
            'invoice' => $invoice->number,
            'amount_cents' => $payment->amount_cents,
            'method' => $payment->method->value,
            'cash_session_id' => $payment->cash_session_id,
        ], TenantContext::get());

        return back()->with('success', 'Pago registrado.');
    }
}
