<?php

namespace App\Enums;

enum ExpenseCategory: string
{
    case Staff = 'staff';
    case Rent = 'rent';
    case Utilities = 'utilities';
    case Maintenance = 'maintenance';
    case Supplies = 'supplies';
    case Marketing = 'marketing';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Staff => 'Personal y nomina',
            self::Rent => 'Alquiler',
            self::Utilities => 'Servicios (luz, agua, internet)',
            self::Maintenance => 'Mantenimiento y equipos',
            self::Supplies => 'Insumos y compras',
            self::Marketing => 'Marketing y publicidad',
            self::Other => 'Otros gastos',
        };
    }

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
