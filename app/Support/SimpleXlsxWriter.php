<?php

namespace App\Support;

use RuntimeException;
use ZipArchive;

class SimpleXlsxWriter
{
    public static function generate(array $report, string $gymName, string $generatedAt): string
    {
        $columns = $report['columns'] ?? [];
        $alignments = $report['alignments'] ?? [];
        $rows = $report['rows'] ?? [];
        $summary = $report['summary'] ?? [];
        $colCount = max(1, count($columns));

        $widths = array_fill(0, $colCount, 14);
        foreach ($columns as $idx => $col) {
            $widths[$idx] = max($widths[$idx], mb_strlen((string) $col) + 6);
        }
        foreach ($rows as $row) {
            foreach ($row as $idx => $cell) {
                if ($idx < $colCount) {
                    $len = mb_strlen((string) $cell);
                    $widths[$idx] = max($widths[$idx], min(52, $len + 6));
                }
            }
        }
        foreach ($summary as $idx => $stat) {
            if ($idx < $colCount) {
                $len = mb_strlen($stat['label'].': '.$stat['value']);
                $widths[$idx] = max($widths[$idx], min(40, $len + 5));
            }
        }

        $lastColLetter = self::colLetter($colCount - 1);
        $sheetRows = [];
        $merges = [];
        $rowNum = 1;

        $sheetRows[] = self::buildRow($rowNum, [
            ['col' => 0, 'value' => strtoupper($gymName).' - '.$report['title'], 'style' => 2],
        ], 26);
        if ($colCount > 1) {
            $merges[] = "A{$rowNum}:{$lastColLetter}{$rowNum}";
        }
        $rowNum++;

        $sheetRows[] = self::buildRow($rowNum, [
            ['col' => 0, 'value' => 'Periodo: '.$report['period_label'].'   |   Emitido: '.$generatedAt, 'style' => 3],
        ], 20);
        if ($colCount > 1) {
            $merges[] = "A{$rowNum}:{$lastColLetter}{$rowNum}";
        }
        $rowNum++;

        $rowNum++;

        if (count($summary) > 0) {
            $summaryCells = [];
            foreach ($summary as $idx => $stat) {
                $summaryCells[] = [
                    'col' => $idx,
                    'value' => $stat['label'].': '.$stat['value'],
                    'style' => 4,
                ];
            }
            $sheetRows[] = self::buildRow($rowNum, $summaryCells, 22);
            $rowNum += 2;
        }

        $headerCells = [];
        foreach ($columns as $idx => $col) {
            $isRight = ($alignments[$idx] ?? 'left') === 'right';
            $headerCells[] = [
                'col' => $idx,
                'value' => (string) $col,
                'style' => $isRight ? 6 : 5,
            ];
        }
        $sheetRows[] = self::buildRow($rowNum, $headerCells, 24);
        $rowNum++;

        foreach ($rows as $row) {
            $dataCells = [];
            foreach ($row as $idx => $cell) {
                $isRight = ($alignments[$idx] ?? 'left') === 'right';
                $dataCells[] = [
                    'col' => $idx,
                    'value' => (string) $cell,
                    'style' => $isRight ? 1 : 0,
                ];
            }
            $sheetRows[] = self::buildRow($rowNum, $dataCells, 20);
            $rowNum++;
        }

        $colsXml = '<cols>';
        foreach ($widths as $idx => $width) {
            $colIdx = $idx + 1;
            $w = number_format((float) $width, 2, '.', '');
            $colsXml .= "<col min=\"{$colIdx}\" max=\"{$colIdx}\" width=\"{$w}\" customWidth=\"1\"/>";
        }
        $colsXml .= '</cols>';

        $mergesXml = '';
        if (count($merges) > 0) {
            $mergesXml = '<mergeCells count="'.count($merges).'">';
            foreach ($merges as $ref) {
                $mergesXml .= "<mergeCell ref=\"{$ref}\"/>";
            }
            $mergesXml .= '</mergeCells>';
        }

        $sheetXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            .'<sheetViews><sheetView workbookViewId="0"/></sheetViews>'
            .'<sheetFormatPr defaultRowHeight="20"/>'
            .$colsXml
            .'<sheetData>'.implode('', $sheetRows).'</sheetData>'
            .$mergesXml
            .'</worksheet>';

        $tempFile = tempnam(sys_get_temp_dir(), 'xlsx_');
        if ($tempFile === false) {
            throw new RuntimeException('No se pudo crear archivo temporal para XLSX.');
        }

        $zip = new ZipArchive();
        if ($zip->open($tempFile, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            @unlink($tempFile);
            throw new RuntimeException('No se pudo inicializar el archivo XLSX.');
        }

        $zip->addFromString('[Content_Types].xml', self::contentTypesXml());
        $zip->addFromString('_rels/.rels', self::relsXml());
        $zip->addFromString('xl/workbook.xml', self::workbookXml());
        $zip->addFromString('xl/_rels/workbook.xml.rels', self::workbookRelsXml());
        $zip->addFromString('xl/styles.xml', self::stylesXml());
        $zip->addFromString('xl/worksheets/sheet1.xml', $sheetXml);
        $zip->close();

        $binary = (string) file_get_contents($tempFile);
        @unlink($tempFile);

        return $binary;
    }

    private static function buildRow(int $rowNum, array $cells, int $height): string
    {
        $xml = "<row r=\"{$rowNum}\" ht=\"{$height}\" customHeight=\"1\">";
        foreach ($cells as $cell) {
            $ref = self::colLetter((int) $cell['col']).$rowNum;
            $style = (int) $cell['style'];
            $escaped = htmlspecialchars((string) $cell['value'], ENT_XML1 | ENT_QUOTES, 'UTF-8');
            $xml .= "<c r=\"{$ref}\" t=\"inlineStr\" s=\"{$style}\"><is><t>{$escaped}</t></is></c>";
        }
        $xml .= '</row>';

        return $xml;
    }

    private static function colLetter(int $index): string
    {
        $letter = '';
        $n = $index + 1;
        while ($n > 0) {
            $rem = ($n - 1) % 26;
            $letter = chr(65 + $rem).$letter;
            $n = intdiv($n - 1, 26);
        }

        return $letter;
    }

    private static function contentTypesXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            .'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            .'<Default Extension="xml" ContentType="application/xml"/>'
            .'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            .'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            .'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
            .'</Types>';
    }

    private static function relsXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            .'</Relationships>';
    }

    private static function workbookXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            .'<sheets><sheet name="Reporte" sheetId="1" r:id="rId1"/></sheets>'
            .'</workbook>';
    }

    private static function workbookRelsXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
            .'<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
            .'</Relationships>';
    }

    private static function stylesXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            .'<fonts count="4">'
            .'<font><sz val="10"/><color rgb="FF111111"/><name val="Calibri"/></font>'
            .'<font><b/><sz val="10"/><color rgb="FF000000"/><name val="Calibri"/></font>'
            .'<font><b/><sz val="13"/><color rgb="FF000000"/><name val="Calibri"/></font>'
            .'<font><sz val="9.5"/><color rgb="FF555555"/><name val="Calibri"/></font>'
            .'</fonts>'
            .'<fills count="4">'
            .'<fill><patternFill patternType="none"/></fill>'
            .'<fill><patternFill patternType="gray125"/></fill>'
            .'<fill><patternFill patternType="solid"><fgColor rgb="FFF3F4F6"/><bgColor indexed="64"/></patternFill></fill>'
            .'<fill><patternFill patternType="solid"><fgColor rgb="FFE5E7EB"/><bgColor indexed="64"/></patternFill></fill>'
            .'</fills>'
            .'<borders count="3">'
            .'<border><left/><right/><top/><bottom/><diagonal/></border>'
            .'<border>'
            .'<left style="thin"><color rgb="FFD1D5DB"/></left>'
            .'<right style="thin"><color rgb="FFD1D5DB"/></right>'
            .'<top style="thin"><color rgb="FFD1D5DB"/></top>'
            .'<bottom style="thin"><color rgb="FFD1D5DB"/></bottom>'
            .'<diagonal/>'
            .'</border>'
            .'<border>'
            .'<left style="thin"><color rgb="FF9CA3AF"/></left>'
            .'<right style="thin"><color rgb="FF9CA3AF"/></right>'
            .'<top style="thin"><color rgb="FF111111"/></top>'
            .'<bottom style="thin"><color rgb="FF111111"/></bottom>'
            .'<diagonal/>'
            .'</border>'
            .'</borders>'
            .'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            .'<cellXfs count="7">'
            .'<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>'
            .'<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'
            .'<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>'
            .'<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>'
            .'<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>'
            .'<xf numFmtId="0" fontId="1" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>'
            .'<xf numFmtId="0" fontId="1" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'
            .'</cellXfs>'
            .'</styleSheet>';
    }
}
