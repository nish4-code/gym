<?php

namespace App\Enums;

enum ClassSessionStatus: string
{
    case Scheduled = 'scheduled';
    case Cancelled = 'cancelled';
    case Completed = 'completed';

    public function label(): string
    {
        return match ($this) {
            self::Scheduled => 'Programada',
            self::Cancelled => 'Cancelada',
            self::Completed => 'Completada',
        };
    }

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
