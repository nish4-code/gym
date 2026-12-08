<?php

namespace App\Enums;

enum CashMovementType: string
{
    case Income = 'income';
    case Expense = 'expense';

    public function label(): string
    {
        return match ($this) {
            self::Income => 'Ingreso',
            self::Expense => 'Gasto',
        };
    }

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
