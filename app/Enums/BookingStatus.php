<?php

namespace App\Enums;

enum BookingStatus: string
{
    case Booked = 'booked';
    case Attended = 'attended';
    case NoShow = 'no_show';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Booked => 'Reservada',
            self::Attended => 'Asistio',
            self::NoShow => 'No asistio',
            self::Cancelled => 'Cancelada',
        };
    }

    public function isActive(): bool
    {
        return in_array($this, [self::Booked, self::Attended], true);
    }

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
