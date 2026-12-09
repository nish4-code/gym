<?php

namespace App\Enums;

enum InventoryMovementType: string
{
    case Purchase = 'purchase';
    case Consumption = 'consumption';
    case Loss = 'loss';
    case Adjustment = 'adjustment';

    public function label(): string
    {
        return match ($this) {
            self::Purchase => 'Compra',
            self::Consumption => 'Consumo',
            self::Loss => 'Pérdida',
            self::Adjustment => 'Ajuste',
        };
    }

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
