<?php

namespace App\Support;

use App\Enums\ExpenseCategory;
use App\Enums\InvoiceStatus;
use App\Enums\PaymentMethod;
use App\Models\AccessLog;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Payment;
use App\Models\PosSale;
use Illuminate\Support\Carbon;

class ReportBuilder
{
    public static function availableTypes(bool $showBilling, bool $showMembers, bool $showAccess): array
    {
        $items = [];

        if ($showBilling) {
            $items[] = [
                'key' => 'income',
                'title' => 'Ingresos consolidados',
                'description' => 'Todos los pagos de membresías y ventas POS del periodo.',
                'category' => 'Finanzas',
            ];
            $items[] = [
                'key' => 'expenses',
                'title' => 'Gastos y personal',
                'description' => 'Detalle de pagos a personal y gastos operativos.',
                'category' => 'Finanzas',
            ];
            $items[] = [
                'key' => 'balance',
                'title' => 'Balance financiero',
                'description' => 'Resumen mensual de ingresos, gastos y balance neto.',
                'category' => 'Finanzas',
            ];
            $items[] = [
                'key' => 'pos_sales',
                'title' => 'Ventas POS',
                'description' => 'Boletas de productos vendidos, cliente, método y total.',
                'category' => 'Ventas',
            ];
            $items[] = [
                'key' => 'debtors',
                'title' => 'Clientes con deuda pendiente',
                'description' => 'Recibos pendientes o vencidos con saldo por cobrar.',
                'category' => 'Cobros',
            ];
        }

        if ($showMembers) {
            $items[] = [
                'key' => 'members',
                'title' => 'Clientes y membresías',
                'description' => 'Listado de clientes registrados en el rango, plan y estado.',
                'category' => 'Clientes',
            ];
        }

        if ($showAccess) {
            $items[] = [
                'key' => 'attendance',
                'title' => 'Asistencia',
                'description' => 'Entradas y salidas registradas con método y resultado.',
                'category' => 'Asistencia',
            ];
        }

        return $items;
    }

    public static function build(string $type, Carbon $start, Carbon $end): array
    {
        return match ($type) {
            'income' => self::income($start, $end),
            'expenses' => self::expenses($start, $end),
            'balance' => self::balance($start, $end),
            'pos_sales' => self::posSales($start, $end),
            'debtors' => self::debtors($start, $end),
            'members' => self::members($start, $end),
            'attendance' => self::attendance($start, $end),
            default => abort(404),
        };
    }

    private static function income(Carbon $start, Carbon $end): array
    {
        $payments = Payment::query()
            ->with(['member', 'invoice'])
            ->whereBetween('paid_at', [$start->toDateTimeString(), $end->toDateTimeString()])
            ->orderBy('paid_at')
            ->get();

        $sales = PosSale::query()
            ->with(['member', 'items'])
            ->whereBetween('sold_at', [$start->toDateTimeString(), $end->toDateTimeString()])
            ->orderBy('sold_at')
            ->get();

        $entries = collect();

        foreach ($payments as $payment) {
            $entries->push([
                'sort' => $payment->paid_at?->timestamp ?? 0,
                'row' => [
                    $payment->paid_at?->format('d/m/Y H:i') ?? '-',
                    'Membresía',
                    $payment->invoice?->number ?? '-',
                    $payment->member?->fullName() ?? 'Cliente',
                    $payment->invoice?->concept ?? 'Pago de suscripción',
                    $payment->method->label(),
                    self::money($payment->amount_cents),
                ],
            ]);
        }

        foreach ($sales as $sale) {
            $productsLabel = $sale->items
                ->map(fn ($item) => "{$item->quantity}x {$item->product_name}")
                ->implode(', ');

            $entries->push([
                'sort' => $sale->sold_at?->timestamp ?? 0,
                'row' => [
                    $sale->sold_at?->format('d/m/Y H:i') ?? '-',
                    'Venta POS',
                    $sale->number,
                    $sale->member?->fullName() ?? 'Cliente de paso',
                    $productsLabel ?: 'Venta de productos',
                    self::methodLabel($sale->payment_method),
                    self::money($sale->total_cents),
                ],
            ]);
        }

        $rows = $entries->sortBy('sort')->pluck('row')->values()->all();
        $membershipsTotal = (int) $payments->sum('amount_cents');
        $posTotal = (int) $sales->sum('total_cents');

        return [
            'key' => 'income',
            'title' => 'REPORTE DE INGRESOS CONSOLIDADOS',
            'subtitle' => 'Membresias y ventas POS',
            'period_label' => self::periodLabel($start, $end),
            'summary' => [
                ['label' => 'Registros', 'value' => (string) count($rows)],
                ['label' => 'Membresias', 'value' => self::money($membershipsTotal)],
                ['label' => 'Ventas POS', 'value' => self::money($posTotal)],
                ['label' => 'TOTAL INGRESOS', 'value' => self::money($membershipsTotal + $posTotal)],
            ],
            'columns' => ['Fecha', 'Origen', 'Comprobante', 'Cliente', 'Detalle', 'Metodo', 'Importe'],
            'alignments' => ['left', 'left', 'left', 'left', 'left', 'left', 'right'],
            'rows' => $rows,
        ];
    }

    private static function expenses(Carbon $start, Carbon $end): array
    {
        $expenses = Expense::query()
            ->with('staffUser')
            ->whereBetween('expense_date', [$start->toDateString(), $end->toDateString()])
            ->orderBy('expense_date')
            ->get();

        $rows = $expenses->map(fn (Expense $expense) => [
            $expense->expense_date?->format('d/m/Y') ?? '-',
            $expense->category->label(),
            $expense->concept,
            $expense->staffUser?->name ?? '-',
            $expense->payment_method->label(),
            $expense->reference ?: '-',
            self::money($expense->amount_cents),
        ])->values()->all();

        $total = (int) $expenses->sum('amount_cents');
        $staff = (int) $expenses->where('category', ExpenseCategory::Staff)->sum('amount_cents');

        return [
            'key' => 'expenses',
            'title' => 'REPORTE DE GASTOS Y PERSONAL',
            'subtitle' => 'Egresos registrados en el periodo',
            'period_label' => self::periodLabel($start, $end),
            'summary' => [
                ['label' => 'Registros', 'value' => (string) count($rows)],
                ['label' => 'Gasto en personal', 'value' => self::money($staff)],
                ['label' => 'Otros gastos', 'value' => self::money($total - $staff)],
                ['label' => 'TOTAL GASTOS', 'value' => self::money($total)],
            ],
            'columns' => ['Fecha', 'Categoria', 'Concepto', 'Personal', 'Metodo', 'Referencia', 'Importe'],
            'alignments' => ['left', 'left', 'left', 'left', 'left', 'left', 'right'],
            'rows' => $rows,
        ];
    }

    private static function balance(Carbon $start, Carbon $end): array
    {
        $payments = Payment::query()
            ->whereBetween('paid_at', [$start->toDateTimeString(), $end->toDateTimeString()])
            ->get(['amount_cents', 'paid_at']);

        $sales = PosSale::query()
            ->whereBetween('sold_at', [$start->toDateTimeString(), $end->toDateTimeString()])
            ->get(['total_cents', 'sold_at']);

        $expenses = Expense::query()
            ->whereBetween('expense_date', [$start->toDateString(), $end->toDateString()])
            ->get(['amount_cents', 'category', 'expense_date']);

        $monthNames = [
            1 => 'Enero',
            2 => 'Febrero',
            3 => 'Marzo',
            4 => 'Abril',
            5 => 'Mayo',
            6 => 'Junio',
            7 => 'Julio',
            8 => 'Agosto',
            9 => 'Septiembre',
            10 => 'Octubre',
            11 => 'Noviembre',
            12 => 'Diciembre',
        ];

        $cursor = $start->copy()->startOfMonth();
        $endMonth = $end->copy()->startOfMonth();
        $rows = [];

        while ($cursor->lte($endMonth)) {
            $ym = $cursor->format('Y-m');
            $mMemb = (int) $payments->filter(fn ($p) => $p->paid_at && $p->paid_at->format('Y-m') === $ym)->sum('amount_cents');
            $mPos = (int) $sales->filter(fn ($s) => $s->sold_at && $s->sold_at->format('Y-m') === $ym)->sum('total_cents');
            $mStaff = (int) $expenses
                ->filter(fn ($e) => $e->expense_date && $e->expense_date->format('Y-m') === $ym && $e->category === ExpenseCategory::Staff)
                ->sum('amount_cents');
            $mOther = (int) $expenses
                ->filter(fn ($e) => $e->expense_date && $e->expense_date->format('Y-m') === $ym && $e->category !== ExpenseCategory::Staff)
                ->sum('amount_cents');
            $mInc = $mMemb + $mPos;
            $mExp = $mStaff + $mOther;

            $rows[] = [
                $monthNames[(int) $cursor->format('n')].' '.$cursor->format('Y'),
                self::money($mMemb),
                self::money($mPos),
                self::money($mInc),
                self::money($mStaff),
                self::money($mExp),
                self::money($mInc - $mExp),
            ];

            $cursor->addMonth();
        }

        $totalMemb = (int) $payments->sum('amount_cents');
        $totalPos = (int) $sales->sum('total_cents');
        $totalInc = $totalMemb + $totalPos;
        $totalExp = (int) $expenses->sum('amount_cents');

        return [
            'key' => 'balance',
            'title' => 'REPORTE DE BALANCE FINANCIERO',
            'subtitle' => 'Ingresos consolidados frente a gastos por mes',
            'period_label' => self::periodLabel($start, $end),
            'summary' => [
                ['label' => 'Total ingresos', 'value' => self::money($totalInc)],
                ['label' => 'Total gastos', 'value' => self::money($totalExp)],
                ['label' => 'BALANCE NETO', 'value' => self::money($totalInc - $totalExp)],
            ],
            'columns' => ['Periodo', 'Membresias', 'Ventas POS', 'Ingresos', 'Personal', 'Gastos', 'Neto'],
            'alignments' => ['left', 'right', 'right', 'right', 'right', 'right', 'right'],
            'rows' => $rows,
        ];
    }

    private static function posSales(Carbon $start, Carbon $end): array
    {
        $sales = PosSale::query()
            ->with(['member', 'user', 'items'])
            ->whereBetween('sold_at', [$start->toDateTimeString(), $end->toDateTimeString()])
            ->orderBy('sold_at')
            ->get();

        $rows = $sales->map(function (PosSale $sale) {
            $itemsLabel = $sale->items
                ->map(fn ($item) => "{$item->quantity}x {$item->product_name}")
                ->implode(', ');

            return [
                $sale->sold_at?->format('d/m/Y H:i') ?? '-',
                $sale->number,
                $sale->member?->fullName() ?? 'Cliente de paso',
                $itemsLabel ?: '-',
                self::methodLabel($sale->payment_method),
                $sale->user?->name ?? 'Recepcion',
                self::money($sale->total_cents),
            ];
        })->values()->all();

        $total = (int) $sales->sum('total_cents');

        return [
            'key' => 'pos_sales',
            'title' => 'REPORTE DE VENTAS POS',
            'subtitle' => 'Detalle de boletas de productos vendidos',
            'period_label' => self::periodLabel($start, $end),
            'summary' => [
                ['label' => 'Ventas', 'value' => (string) count($rows)],
                ['label' => 'TOTAL VENTAS POS', 'value' => self::money($total)],
            ],
            'columns' => ['Fecha', 'Boleta', 'Cliente', 'Productos', 'Metodo', 'Atendido por', 'Total'],
            'alignments' => ['left', 'left', 'left', 'left', 'left', 'left', 'right'],
            'rows' => $rows,
        ];
    }

    private static function debtors(Carbon $start, Carbon $end): array
    {
        $unresolved = [InvoiceStatus::Paid->value, InvoiceStatus::Cancelled->value];

        $invoices = Invoice::query()
            ->with('member')
            ->withSum('payments', 'amount_cents')
            ->whereNotIn('status', $unresolved)
            ->whereBetween('issue_date', [$start->toDateString(), $end->toDateString()])
            ->orderBy('due_date')
            ->get()
            ->filter(fn (Invoice $inv) => $inv->amount_cents > (int) ($inv->payments_sum_amount_cents ?? 0));

        $totalBalance = 0;

        $rows = $invoices->map(function (Invoice $invoice) use (&$totalBalance) {
            $paid = (int) ($invoice->payments_sum_amount_cents ?? 0);
            $balance = max(0, $invoice->amount_cents - $paid);
            $totalBalance += $balance;

            return [
                $invoice->number,
                $invoice->member?->fullName() ?? 'Cliente',
                $invoice->member?->phone ?: '-',
                $invoice->concept,
                $invoice->due_date?->format('d/m/Y') ?? '-',
                self::money($invoice->amount_cents),
                self::money($paid),
                self::money($balance),
            ];
        })->values()->all();

        return [
            'key' => 'debtors',
            'title' => 'REPORTE DE CLIENTES CON DEUDA PENDIENTE',
            'subtitle' => 'Recibos emitidos en el periodo con saldo por cobrar',
            'period_label' => self::periodLabel($start, $end),
            'summary' => [
                ['label' => 'Recibos pendientes', 'value' => (string) count($rows)],
                ['label' => 'TOTAL POR COBRAR', 'value' => self::money($totalBalance)],
            ],
            'columns' => ['Recibo', 'Cliente', 'Telefono', 'Concepto', 'Vence', 'Importe', 'Pagado', 'Saldo'],
            'alignments' => ['left', 'left', 'left', 'left', 'left', 'right', 'right', 'right'],
            'rows' => $rows,
        ];
    }

    private static function members(Carbon $start, Carbon $end): array
    {
        $members = Member::query()
            ->with(['memberships' => fn ($query) => $query->with('plan')->orderByDesc('ends_on')])
            ->whereBetween('joined_at', [$start->toDateString(), $end->toDateString()])
            ->orderByDesc('joined_at')
            ->get();

        $rows = $members->map(function (Member $member) {
            $latest = $member->memberships->first();

            return [
                $member->access_code ? '#'.$member->access_code : '-',
                $member->fullName(),
                $member->document_number ?: '-',
                $member->phone ?: '-',
                $latest?->plan?->name ?? 'Sin plan',
                $latest?->ends_on?->format('d/m/Y') ?? '-',
                $member->status->label(),
                $member->joined_at?->format('d/m/Y') ?? '-',
            ];
        })->values()->all();

        $active = $members->filter(fn (Member $m) => $m->status->value === 'active')->count();

        return [
            'key' => 'members',
            'title' => 'REPORTE DE CLIENTES Y MEMBRESIAS',
            'subtitle' => 'Clientes registrados dentro del rango seleccionado',
            'period_label' => self::periodLabel($start, $end),
            'summary' => [
                ['label' => 'Registrados', 'value' => (string) count($rows)],
                ['label' => 'Activos', 'value' => (string) $active],
            ],
            'columns' => ['Codigo', 'Cliente', 'Documento', 'Telefono', 'Plan', 'Vence', 'Estado', 'Registro'],
            'alignments' => ['left', 'left', 'left', 'left', 'left', 'left', 'left', 'left'],
            'rows' => $rows,
        ];
    }

    private static function attendance(Carbon $start, Carbon $end): array
    {
        $logs = AccessLog::query()
            ->with(['member', 'registeredBy'])
            ->whereBetween('checked_in_at', [$start->toDateTimeString(), $end->toDateTimeString()])
            ->orderByDesc('checked_in_at')
            ->limit(1000)
            ->get();

        $rows = $logs->map(fn (AccessLog $log) => [
            $log->checked_in_at?->format('d/m/Y H:i') ?? '-',
            $log->member?->access_code ? '#'.$log->member->access_code : '-',
            $log->member?->fullName() ?? 'Cliente',
            $log->direction->label(),
            $log->method->label(),
            $log->granted ? 'Permitido' : 'Denegado',
            $log->reason ?: '-',
        ])->values()->all();

        $granted = $logs->where('granted', true)->count();
        $denied = $logs->where('granted', false)->count();

        return [
            'key' => 'attendance',
            'title' => 'REPORTE DE ASISTENCIA',
            'subtitle' => 'Registro de entradas y salidas del periodo',
            'period_label' => self::periodLabel($start, $end),
            'summary' => [
                ['label' => 'Total registros', 'value' => (string) count($rows)],
                ['label' => 'Permitidos', 'value' => (string) $granted],
                ['label' => 'Denegados', 'value' => (string) $denied],
            ],
            'columns' => ['Fecha y hora', 'Codigo', 'Cliente', 'Tipo', 'Metodo', 'Resultado', 'Detalle'],
            'alignments' => ['left', 'left', 'left', 'left', 'left', 'left', 'left'],
            'rows' => $rows,
        ];
    }

    private static function periodLabel(Carbon $start, Carbon $end): string
    {
        return $start->format('d/m/Y').' al '.$end->format('d/m/Y');
    }

    private static function money(int $cents): string
    {
        return 'S/ '.number_format($cents / 100, 2, '.', ',');
    }

    private static function methodLabel(string $method): string
    {
        if ($method === 'mixed') {
            return 'Pago mixto';
        }

        return PaymentMethod::tryFrom($method)?->label() ?? ucfirst($method);
    }
}
