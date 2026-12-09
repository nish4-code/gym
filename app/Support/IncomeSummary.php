<?php

namespace App\Support;

use App\Enums\PaymentMethod;
use App\Models\Payment;
use App\Models\PosSale;

class IncomeSummary
{
    public static function current(): array
    {
        $todayStart = now()->startOfDay();
        $monthStart = now()->startOfMonth();

        $monthPayments = Payment::query()
            ->where('paid_at', '>=', $monthStart)
            ->get(['amount_cents', 'method', 'paid_at']);

        $monthSales = PosSale::query()
            ->where('sold_at', '>=', $monthStart)
            ->get(['total_cents', 'payment_method', 'payment_breakdown', 'sold_at']);

        $membershipsMonth = 0;
        $membershipsToday = 0;
        $posMonth = 0;
        $posToday = 0;

        $byMethod = [];
        foreach (PaymentMethod::cases() as $method) {
            $byMethod[$method->value] = [
                'method' => $method->value,
                'label' => $method->label(),
                'month_cents' => 0,
                'today_cents' => 0,
            ];
        }

        foreach ($monthPayments as $payment) {
            $amount = (int) $payment->amount_cents;
            $methodKey = $payment->method instanceof PaymentMethod ? $payment->method->value : (string) $payment->method;
            $isToday = $payment->paid_at && $payment->paid_at->gte($todayStart);

            $membershipsMonth += $amount;
            if ($isToday) {
                $membershipsToday += $amount;
            }

            if (isset($byMethod[$methodKey])) {
                $byMethod[$methodKey]['month_cents'] += $amount;
                if ($isToday) {
                    $byMethod[$methodKey]['today_cents'] += $amount;
                }
            }
        }

        foreach ($monthSales as $sale) {
            $total = (int) $sale->total_cents;
            $isToday = $sale->sold_at && $sale->sold_at->gte($todayStart);

            $posMonth += $total;
            if ($isToday) {
                $posToday += $total;
            }

            if (is_array($sale->payment_breakdown) && count($sale->payment_breakdown) > 0) {
                foreach ($sale->payment_breakdown as $part) {
                    $methodKey = (string) ($part['method'] ?? 'other');
                    $partAmount = (int) ($part['amount_cents'] ?? 0);

                    if (isset($byMethod[$methodKey])) {
                        $byMethod[$methodKey]['month_cents'] += $partAmount;
                        if ($isToday) {
                            $byMethod[$methodKey]['today_cents'] += $partAmount;
                        }
                    }
                }
            } else {
                $methodKey = (string) $sale->payment_method;
                if (isset($byMethod[$methodKey])) {
                    $byMethod[$methodKey]['month_cents'] += $total;
                    if ($isToday) {
                        $byMethod[$methodKey]['today_cents'] += $total;
                    }
                }
            }
        }

        return [
            'today_total_cents' => $membershipsToday + $posToday,
            'today_memberships_cents' => $membershipsToday,
            'today_pos_cents' => $posToday,
            'month_total_cents' => $membershipsMonth + $posMonth,
            'month_memberships_cents' => $membershipsMonth,
            'month_pos_cents' => $posMonth,
            'by_method' => array_values($byMethod),
        ];
    }
}
