import { Badge } from '@/components/ui/badge';

const memberStatuses = {
    active: { label: 'Activo', variant: 'success' },
    inactive: { label: 'Inactivo', variant: 'outline' },
    frozen: { label: 'Congelado', variant: 'warning' },
};

const membershipStatuses = {
    active: { label: 'Vigente', variant: 'success' },
    expired: { label: 'Vencida', variant: 'destructive' },
    cancelled: { label: 'Cancelada', variant: 'outline' },
};

export function MemberStatusBadge({ status, label }) {
    const current = memberStatuses[status] ?? memberStatuses.inactive;

    return <Badge variant={current.variant}>{label ?? current.label}</Badge>;
}

export function MembershipStatusBadge({ status, label }) {
    const current = membershipStatuses[status] ?? membershipStatuses.expired;

    return <Badge variant={current.variant}>{label ?? current.label}</Badge>;
}
