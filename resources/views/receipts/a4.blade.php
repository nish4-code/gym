<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Boleta {{ $receipt['number'] }}</title>
    <style>
        @page {
            margin: 34pt 38pt;
        }
        * {
            box-sizing: border-box;
        }
        body {
            margin: 0;
            padding: 0;
            font-family: "DejaVu Sans Mono", "DejaVu Sans", monospace;
            font-size: 10pt;
            line-height: 1.5;
            color: #111111;
            background-color: #ffffff;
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
            color: #555555;
            font-size: 9pt;
        }
        .gym-name {
            font-size: 17pt;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.8pt;
            margin-bottom: 3pt;
            color: #000000;
        }
        .doc-title {
            font-size: 12pt;
            font-weight: bold;
            letter-spacing: 1pt;
            margin-top: 4pt;
            color: #000000;
        }
        .doc-number {
            font-size: 11pt;
            font-weight: bold;
            margin-top: 2pt;
            color: #111111;
        }
        .divider {
            border-top: 1pt dashed #555555;
            margin: 14pt 0;
        }
        .divider-solid {
            border-top: 1.5pt solid #111111;
            margin: 14pt 0;
        }
        .meta-table td {
            padding: 3pt 0;
            vertical-align: top;
            font-size: 9.5pt;
        }
        .meta-label {
            color: #555555;
            width: 24%;
        }
        .items-table th {
            font-size: 9pt;
            text-transform: uppercase;
            color: #111111;
            padding: 6pt 4pt;
            border-top: 1pt solid #111111;
            border-bottom: 1pt dashed #555555;
            text-align: left;
            letter-spacing: 0.4pt;
        }
        .items-table td {
            padding: 8pt 4pt;
            vertical-align: top;
            font-size: 9.5pt;
            border-bottom: 0.5pt dashed #bbbbbb;
        }
        .items-table tbody tr:last-child td {
            border-bottom: none;
        }
        .totals-wrap {
            width: 100%;
        }
        .totals-wrap td {
            vertical-align: top;
        }
        .totals-table td {
            padding: 3.5pt 0;
            font-size: 10pt;
        }
        .grand-total td {
            font-size: 13pt;
            font-weight: bold;
            padding-top: 8pt;
            border-top: 1.5pt solid #111111;
            color: #000000;
        }
        .section-heading {
            font-size: 9pt;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.5pt;
            color: #333333;
            margin-bottom: 6pt;
        }
        .payment-table td {
            padding: 3pt 0;
            font-size: 9.5pt;
        }
        .status-box {
            display: inline-block;
            border: 1.2pt solid #111111;
            padding: 4pt 16pt;
            font-size: 9.5pt;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 1pt;
            color: #000000;
        }
        .notes-box {
            margin-top: 12pt;
            padding: 8pt 10pt;
            border: 0.75pt dashed #666666;
            font-size: 9pt;
            color: #333333;
        }
        .footer {
            margin-top: 22pt;
            text-align: center;
            font-size: 9pt;
            color: #555555;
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
            <td class="bold">{{ $receipt['issued_at'] }}</td>
            <td class="meta-label">Atendido por:</td>
            <td class="right">{{ $receipt['cashier'] }}</td>
        </tr>
        <tr>
            <td class="meta-label">Cliente:</td>
            <td class="bold">{{ $receipt['customer_name'] }}</td>
            <td class="meta-label">Documento:</td>
            <td class="right">{{ $receipt['customer_document'] ?? '-' }}</td>
        </tr>
        @if($receipt['customer_code'] || $receipt['customer_phone'])
            <tr>
                <td class="meta-label">Codigo:</td>
                <td>{{ $receipt['customer_code'] ?? '-' }}</td>
                <td class="meta-label">Telefono:</td>
                <td class="right">{{ $receipt['customer_phone'] ?? '-' }}</td>
            </tr>
        @endif
        @if($receipt['validity'])
            <tr>
                <td class="meta-label">Vigencia:</td>
                <td colspan="3" class="bold">{{ $receipt['validity'] }}</td>
            </tr>
        @endif
    </table>

    <div class="divider"></div>

    <table class="items-table">
        <thead>
            <tr>
                <th style="width: 52%;">Descripcion</th>
                <th class="center" style="width: 12%;">Cant.</th>
                <th class="right" style="width: 18%;">P. Unit.</th>
                <th class="right" style="width: 18%;">Importe</th>
            </tr>
        </thead>
        <tbody>
            @foreach($receipt['items'] as $item)
                <tr>
                    <td class="bold">{{ $item['name'] }}</td>
                    <td class="center">{{ $item['quantity'] }}</td>
                    <td class="right">{{ $formatMoney($item['unit_price_cents']) }}</td>
                    <td class="right bold">{{ $formatMoney($item['subtotal_cents']) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <div class="divider-solid"></div>

    <table class="totals-wrap">
        <tr>
            <td style="width: 52%; padding-right: 24pt;">
                <div class="section-heading">Forma de pago</div>
                @if(count($receipt['payments']) > 0)
                    <table class="payment-table">
                        @foreach($receipt['payments'] as $payment)
                            <tr>
                                <td>
                                    {{ $payment['label'] }}
                                    @if($payment['reference'])
                                        <span class="muted">({{ $payment['reference'] }})</span>
                                    @endif
                                </td>
                                <td class="right bold">{{ $formatMoney($payment['amount_cents']) }}</td>
                            </tr>
                        @endforeach
                    </table>
                @else
                    <div class="muted">Sin pagos registrados aun.</div>
                @endif
            </td>
            <td style="width: 48%;">
                <table class="totals-table">
                    <tr>
                        <td class="muted">Subtotal</td>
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
                    <tr class="grand-total">
                        <td>TOTAL</td>
                        <td class="right">{{ $formatMoney($receipt['total_cents']) }}</td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    @if($receipt['notes'])
        <div class="notes-box">
            <span class="bold">Nota:</span> {{ $receipt['notes'] }}
        </div>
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
