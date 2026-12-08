<?php

namespace App\Enums;

enum IncidentStatus: string
{
    case Open = 'open';
    case InProgress = 'in_progress';
    case Resolved = 'resolved';

    public function label(): string
    {
        return match ($this) {
            self::Open => 'Abierta',
            self::InProgress => 'En curso',
            self::Resolved => 'Resuelta',
        };
    }

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
