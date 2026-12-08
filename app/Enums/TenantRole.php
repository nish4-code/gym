<?php

namespace App\Enums;

enum TenantRole: string
{
    case Admin = 'admin';
    case Manager = 'manager';
    case Reception = 'reception';
    case Trainer = 'trainer';
    case Member = 'member';

    public function label(): string
    {
        return match ($this) {
            self::Admin => 'Administrador',
            self::Manager => 'Gerente',
            self::Reception => 'Recepcion',
            self::Trainer => 'Entrenador',
            self::Member => 'Socio',
        };
    }

    public function description(): string
    {
        return match ($this) {
            self::Admin => 'Control total del gimnasio, del equipo y de la configuracion.',
            self::Manager => 'Gestion operativa y del equipo de recepcion y entrenadores.',
            self::Reception => 'Atencion al socio, cobros y control de accesos.',
            self::Trainer => 'Clases, reservas y seguimiento de socios.',
            self::Member => 'Acceso al area del socio.',
        };
    }

    public function isStaff(): bool
    {
        return $this !== self::Member;
    }

    public function canManageTeam(): bool
    {
        return in_array($this, [self::Admin, self::Manager], true);
    }

    public function canAssignRoles(): bool
    {
        return $this === self::Admin;
    }

    public function canViewMembers(): bool
    {
        return $this->isStaff();
    }

    public function canManageMembers(): bool
    {
        return in_array($this, [self::Admin, self::Manager, self::Reception], true);
    }

    public function canDeleteMembers(): bool
    {
        return in_array($this, [self::Admin, self::Manager], true);
    }

    public function canManageMembershipPlans(): bool
    {
        return in_array($this, [self::Admin, self::Manager], true);
    }

    public function canViewBilling(): bool
    {
        return in_array($this, [self::Admin, self::Manager, self::Reception], true);
    }

    public function canManageBilling(): bool
    {
        return in_array($this, [self::Admin, self::Manager, self::Reception], true);
    }

    public function canDeleteInvoices(): bool
    {
        return in_array($this, [self::Admin, self::Manager], true);
    }

    public function canManageCash(): bool
    {
        return in_array($this, [self::Admin, self::Manager, self::Reception], true);
    }

    public function canCloseCash(): bool
    {
        return in_array($this, [self::Admin, self::Manager], true);
    }

    public function canViewClasses(): bool
    {
        return $this->isStaff();
    }

    public function canManageClasses(): bool
    {
        return in_array($this, [self::Admin, self::Manager], true);
    }

    public function canManageBookings(): bool
    {
        return in_array($this, [self::Admin, self::Manager, self::Reception], true);
    }

    public function canManageAttendance(): bool
    {
        return $this->isStaff();
    }

    public function canViewAccess(): bool
    {
        return in_array($this, [self::Admin, self::Manager, self::Reception], true);
    }

    public function canManageAccess(): bool
    {
        return in_array($this, [self::Admin, self::Manager, self::Reception], true);
    }

    public function canViewReports(): bool
    {
        return in_array($this, [self::Admin, self::Manager], true);
    }

    public function canViewIncidents(): bool
    {
        return $this->isStaff();
    }

    public function canManageIncidents(): bool
    {
        return in_array($this, [self::Admin, self::Manager], true);
    }

    public function canViewInventory(): bool
    {
        return $this->isStaff();
    }

    public function canManageInventory(): bool
    {
        return in_array($this, [self::Admin, self::Manager], true);
    }

    public function canViewChecklists(): bool
    {
        return $this->isStaff();
    }

    public function canManageChecklists(): bool
    {
        return in_array($this, [self::Admin, self::Manager], true);
    }

    public function canViewAnnouncements(): bool
    {
        return $this->isStaff();
    }

    public function canManageAnnouncements(): bool
    {
        return in_array($this, [self::Admin, self::Manager], true);
    }

    public function canManageRole(self $target): bool
    {
        if (! $this->canManageTeam() || ! $target->isStaff()) {
            return false;
        }

        return $this === self::Admin || in_array($target, [self::Reception, self::Trainer], true);
    }

    public function assignableRoles(): array
    {
        return match ($this) {
            self::Admin => [self::Admin, self::Manager, self::Reception, self::Trainer],
            self::Manager => [self::Reception, self::Trainer],
            default => [],
        };
    }

    public static function staff(): array
    {
        return [self::Admin, self::Manager, self::Reception, self::Trainer];
    }

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
