<?php

namespace App\Enums;

enum InvoiceStatus: string
{
    case Pending = 'pending';
    case Paid = 'paid';
    case Overdue = 'overdue';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'Pendiente',
            self::Paid => 'Pagado',
            self::Overdue => 'Vencido',
            self::Cancelled => 'Cancelado',
        };
    }

    public function isPayable(): bool
    {
        return in_array($this, [self::Pending, self::Overdue], true);
    }

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
