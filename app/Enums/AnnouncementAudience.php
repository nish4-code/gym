<?php

namespace App\Enums;

enum AnnouncementAudience: string
{
    case All = 'all';
    case Staff = 'staff';
    case Members = 'members';

    public function label(): string
    {
        return match ($this) {
            self::All => 'Todos',
            self::Staff => 'Personal',
            self::Members => 'Socios',
        };
    }

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
