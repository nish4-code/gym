<?php

namespace App\Enums;

enum AccessMethod: string
{
    case Manual = 'manual';
    case Qr = 'qr';
    case Card = 'card';

    public function label(): string
    {
        return match ($this) {
            self::Manual => 'Manual',
            self::Qr => 'QR',
            self::Card => 'Tarjeta',
        };
    }

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
