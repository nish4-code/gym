<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>{{ $report['title'] }}</title>
    <style>
        @page {
            margin: 28pt 28pt;
        }
        * {
            box-sizing: border-box;
        }
        body {
            margin: 0;
            padding: 0;
            font-family: "DejaVu Sans Mono", "DejaVu Sans", monospace;
            font-size: 8.5pt;
            line-height: 1.4;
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
        .left {
            text-align: left;
        }
        .bold {
            font-weight: bold;
        }
        .muted {
            color: #555555;
            font-size: 8pt;
        }
        .gym-name {
            font-size: 15pt;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.8pt;
            color: #000000;
        }
        .doc-title {
            font-size: 11pt;
            font-weight: bold;
            letter-spacing: 0.6pt;
            margin-top: 4pt;
            color: #000000;
        }
        .divider {
            border-top: 1pt dashed #555555;
            margin: 10pt 0;
        }
        .divider-solid {
            border-top: 1.2pt solid #111111;
            margin: 10pt 0;
        }
        .summary-table {
            border: 0.75pt solid #111111;
            margin-bottom: 12pt;
        }
        .summary-table td {
            padding: 6pt 8pt;
            border-right: 0.75pt dashed #666666;
            vertical-align: top;
        }
        .summary-table td:last-child {
            border-right: none;
        }
        .summary-label {
            font-size: 7.5pt;
            text-transform: uppercase;
            color: #555555;
        }
        .summary-value {
            font-size: 10pt;
            font-weight: bold;
            color: #000000;
            margin-top: 2pt;
        }
        .data-table thead th {
            font-size: 7.8pt;
            text-transform: uppercase;
            color: #000000;
            padding: 6pt 5pt;
            border-top: 1pt solid #111111;
            border-bottom: 1pt dashed #444444;
            font-weight: bold;
        }
        .data-table tbody td {
            padding: 5.5pt 5pt;
            border-bottom: 0.5pt dashed #bbbbbb;
            vertical-align: top;
            font-size: 8pt;
        }
        .data-table tbody tr:last-child td {
            border-bottom: 1pt solid #111111;
        }
        .empty-box {
            border: 0.75pt dashed #666666;
            padding: 18pt;
            text-align: center;
            color: #555555;
        }
        .footer {
            margin-top: 16pt;
            text-align: center;
            font-size: 7.5pt;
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
        <div class="doc-title">{{ $report['title'] }}</div>
        <div class="muted">{{ $report['subtitle'] }}</div>
        <div class="muted" style="margin-top: 2pt;">
            Periodo: <span class="bold" style="color: #111111;">{{ $report['period_label'] }}</span> · Emitido: {{ $generatedAt }}
        </div>
    </div>

    <div class="divider"></div>

    @if(count($report['summary']) > 0)
        <table class="summary-table">
            <tr>
                @foreach($report['summary'] as $stat)
                    <td>
                        <div class="summary-label">{{ $stat['label'] }}</div>
                        <div class="summary-value">{{ $stat['value'] }}</div>
                    </td>
                @endforeach
            </tr>
        </table>
    @endif

    @if(count($report['rows']) === 0)
        <div class="empty-box">
            No se encontraron registros para el rango de fechas seleccionado.
        </div>
    @else
        <table class="data-table">
            <thead>
                <tr>
                    @foreach($report['columns'] as $colIndex => $column)
                        <th class="{{ $report['alignments'][$colIndex] ?? 'left' }}">{{ $column }}</th>
                    @endforeach
                </tr>
            </thead>
            <tbody>
                @foreach($report['rows'] as $row)
                    <tr>
                        @foreach($row as $cellIndex => $cell)
                            <td class="{{ $report['alignments'][$cellIndex] ?? 'left' }}">{{ $cell }}</td>
                        @endforeach
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    <div class="footer">
        Reporte interno generado por {{ $tenant?->name ?? 'el gimnasio' }}.
    </div>
</body>
</html>
