<?php

namespace App\Enums;

enum DocumentType: string
{
    case Dni = 'dni';
    case Nie = 'nie';
    case Passport = 'passport';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Dni => 'DNI',
            self::Nie => 'NIE',
            self::Passport => 'Pasaporte',
            self::Other => 'Otro',
        };
    }

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
