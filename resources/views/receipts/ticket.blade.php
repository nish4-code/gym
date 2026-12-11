<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Boleta {{ $receipt['number'] }}</title>
    <style>
        @page {
            margin: 10pt 10pt;
        }
        * {
            box-sizing: border-box;
        }
        body {
            margin: 0;
            padding: 0;
            font-family: "DejaVu Sans Mono", "DejaVu Sans", monospace;
            font-size: 8.5pt;
            line-height: 1.35;
            color: #111827;
        }
        table {
            width: 100%;
            border-collapse: collapse;
        }
        .center {
            text-align: center;
        }
        .right {
            text-align: right;
        }
        .bold {
            font-weight: bold;
        }
        .muted {
            color: #4b5563;
            font-size: 7.5pt;
        }
        .gym-name {
            font-size: 11pt;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.4pt;
            margin-bottom: 2pt;
        }
        .doc-title {
            font-size: 9pt;
            font-weight: bold;
            letter-spacing: 0.5pt;
            margin-top: 2pt;
        }
        .doc-number {
            font-size: 8.5pt;
            margin-top: 1pt;
        }
        .divider {
            border-top: 1pt dashed #6b7280;
            margin: 6pt 0;
        }
        .divider-solid {
            border-top: 1pt solid #111827;
            margin: 6pt 0;
        }
        .meta-table td {
            padding: 1pt 0;
            vertical-align: top;
            font-size: 8pt;
        }
        .meta-label {
            color: #4b5563;
            width: 34%;
        }
        .items-table th {
            font-size: 7.5pt;
            text-transform: uppercase;
            color: #4b5563;
            padding: 2pt 0 3pt 0;
            border-bottom: 0.75pt dashed #9ca3af;
            text-align: left;
        }
        .items-table td {
            padding: 3pt 0;
            vertical-align: top;
            font-size: 8pt;
        }
        .totals-table td {
            padding: 1.5pt 0;
            font-size: 8.5pt;
        }
        .grand-total td {
            font-size: 10pt;
            font-weight: bold;
            padding: 3pt 0 2pt 0;
        }
        .status-box {
            display: inline-block;
            border: 0.75pt solid #111827;
            padding: 2pt 8pt;
            font-size: 7.5pt;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.5pt;
            margin-top: 4pt;
        }
        .footer {
            margin-top: 8pt;
            text-align: center;
            font-size: 7.5pt;
            color: #4b5563;
        }
    </style>
</head>
<body>
    <div class="center">
        <div class="gym-name">{{ $tenant?->name ?? 'GIMNASIO' }}</div>
        @if($tenant?->domain)
            <div class="muted">{{ $tenant->domain }}</div>
        @endif
        <div class="divider"></div>
        <div class="doc-title">BOLETA DE VENTA</div>
        <div class="doc-number">{{ $receipt['number'] }}</div>
        <div class="muted">{{ $receipt['type'] }}</div>
    </div>

    <div class="divider"></div>

    <table class="meta-table">
        <tr>
            <td class="meta-label">Fecha:</td>
            <td class="right">{{ $receipt['issued_at'] }}</td>
        </tr>
        <tr>
            <td class="meta-label">Cliente:</td>
            <td class="right bold">{{ $receipt['customer_name'] }}</td>
        </tr>
        @if($receipt['customer_document'])
            <tr>
                <td class="meta-label">Documento:</td>
                <td class="right">{{ $receipt['customer_document'] }}</td>
            </tr>
        @endif
        @if($receipt['customer_code'])
            <tr>
                <td class="meta-label">Codigo:</td>
                <td class="right">{{ $receipt['customer_code'] }}</td>
            </tr>
        @endif
        @if($receipt['validity'])
            <tr>
                <td class="meta-label">Vigencia:</td>
                <td class="right">{{ $receipt['validity'] }}</td>
            </tr>
        @endif
        <tr>
            <td class="meta-label">Atendido por:</td>
            <td class="right">{{ $receipt['cashier'] }}</td>
        </tr>
    </table>

    <div class="divider"></div>

    <table class="items-table">
        <thead>
            <tr>
                <th>Descripcion</th>
                <th class="right" style="width: 32%;">Importe</th>
            </tr>
        </thead>
        <tbody>
            @foreach($receipt['items'] as $item)
                <tr>
                    <td>
                        <div class="bold">{{ $item['name'] }}</div>
                        @if($item['quantity'] > 1)
                            <div class="muted">{{ $item['quantity'] }} x {{ $formatMoney($item['unit_price_cents']) }}</div>
                        @endif
                    </td>
                    <td class="right bold">{{ $formatMoney($item['subtotal_cents']) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <div class="divider-solid"></div>

    <table class="totals-table">
        <tr class="grand-total">
            <td>TOTAL</td>
            <td class="right">{{ $formatMoney($receipt['total_cents']) }}</td>
        </tr>
        <tr>
            <td class="muted">Pagado</td>
            <td class="right">{{ $formatMoney($receipt['paid_cents']) }}</td>
        </tr>
        @if($receipt['balance_cents'] > 0)
            <tr>
                <td class="bold">Saldo pendiente</td>
                <td class="right bold">{{ $formatMoney($receipt['balance_cents']) }}</td>
            </tr>
        @endif
    </table>

    @if(count($receipt['payments']) > 0)
        <div class="divider"></div>
        <div class="muted bold" style="text-transform: uppercase; margin-bottom: 2pt;">Forma de pago</div>
        <table class="meta-table">
            @foreach($receipt['payments'] as $payment)
                <tr>
                    <td>
                        {{ $payment['label'] }}
                        @if($payment['reference'])
                            ({{ $payment['reference'] }})
                        @endif
                    </td>
                    <td class="right">{{ $formatMoney($payment['amount_cents']) }}</td>
                </tr>
            @endforeach
        </table>
    @endif

    @if($receipt['notes'])
        <div class="divider"></div>
        <div class="muted">Nota: {{ $receipt['notes'] }}</div>
    @endif

    <div class="divider"></div>

    <div class="center">
        <span class="status-box">{{ $receipt['status_label'] }}</span>
    </div>

    <div class="footer">
        <div>Gracias por entrenar con nosotros.</div>
        <div>Comprobante interno de control.</div>
    </div>
</body>
</html>
