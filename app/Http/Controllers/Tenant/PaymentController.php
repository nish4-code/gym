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

        $lines = isset($data['payments'])
            ? $data['payments']
            : [[
                'amount_cents' => $data['amount_cents'],
                'method' => $data['method'],
                'reference' => $data['reference'] ?? null,
            ]];

        $hasCash = collect($lines)->contains(fn (array $line) => $line['method'] === PaymentMethod::Cash->value);
        $session = $hasCash
            ? CashSession::where('status', CashSessionStatus::Open->value)->latest('opened_at')->first()
            : null;

        $createdPayments = DB::transaction(function () use ($data, $invoice, $lines, $session, $user) {
            $paidBefore = (int) $invoice->payments()->sum('amount_cents');
            $addedCents = 0;
            $created = [];
            $now = now();

            foreach ($lines as $line) {
                $isCash = $line['method'] === PaymentMethod::Cash->value;

                $payment = Payment::create([
                    'invoice_id' => $invoice->id,
                    'member_id' => $invoice->member_id,
                    'cash_session_id' => $isCash ? $session?->id : null,
                    'amount_cents' => $line['amount_cents'],
                    'method' => $line['method'],
                    'reference' => $line['reference'] ?? null,
                    'notes' => $data['notes'] ?? null,
                    'paid_at' => $now,
                    'user_id' => $user->id,
                ]);

                if ($isCash && $session) {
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

                $addedCents += $payment->amount_cents;
                $created[] = $payment;
            }

            if ($paidBefore + $addedCents >= $invoice->amount_cents) {
                $invoice->loadMissing('membership.plan');
                $membership = $invoice->membership;
                $dueDate = $invoice->due_date;

                if ($membership && $membership->plan) {
                    $paidDay = $now->copy()->startOfDay();

                    if ($membership->starts_on->isBefore($paidDay) && $membership->ends_on->isBefore($paidDay->copy()->addDays($membership->plan->duration_days))) {
                        $membership->update([
                            'ends_on' => $paidDay->copy()->addDays($membership->plan->duration_days)->toDateString(),
                        ]);
                    }

                    $dueDate = $membership->ends_on;
                }

                $invoice->update([
                    'status' => InvoiceStatus::Paid->value,
                    'paid_at' => $now,
                    'due_date' => $dueDate->toDateString(),
                ]);
            }

            return $created;
        });

        foreach ($createdPayments as $payment) {
            AuditLogger::log('payment.created', $payment, [
                'invoice' => $invoice->number,
                'amount_cents' => $payment->amount_cents,
                'method' => $payment->method->value,
                'cash_session_id' => $payment->cash_session_id,
            ], TenantContext::get());
        }

        $message = count($createdPayments) > 1 ? 'Pago mixto registrado.' : 'Pago registrado.';

        return back()->with('success', $message);
    }
}
