import { Badge } from '@/components/ui/badge';

export const statusLabels = {
    pending: 'Pendiente',
    active: 'Activo',
    suspended: 'Suspendido',
    cancelled: 'Cancelado',
};

const statuses = {
    pending: { label: statusLabels.pending, variant: 'warning' },
    active: { label: statusLabels.active, variant: 'success' },
    suspended: { label: statusLabels.suspended, variant: 'destructive' },
    cancelled: { label: statusLabels.cancelled, variant: 'outline' },
};

export function StatusBadge({ status }) {
    const current = statuses[status] ?? statuses.pending;

    return <Badge variant={current.variant}>{current.label}</Badge>;
}
