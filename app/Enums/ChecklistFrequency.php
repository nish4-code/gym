<?php

namespace App\Enums;

enum ChecklistFrequency: string
{
    case Daily = 'daily';
    case Weekly = 'weekly';
    case Monthly = 'monthly';

    public function label(): string
    {
        return match ($this) {
            self::Daily => 'Diario',
            self::Weekly => 'Semanal',
            self::Monthly => 'Mensual',
        };
    }

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
