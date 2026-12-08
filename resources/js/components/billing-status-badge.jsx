import { Badge } from '@/components/ui/badge';

const invoiceStatuses = {
    pending: { label: 'Pendiente', variant: 'warning' },
    paid: { label: 'Pagado', variant: 'success' },
    overdue: { label: 'Vencido', variant: 'destructive' },
    cancelled: { label: 'Cancelado', variant: 'outline' },
};

const cashStatuses = {
    open: { label: 'Abierta', variant: 'success' },
    closed: { label: 'Cerrada', variant: 'outline' },
};

export function InvoiceStatusBadge({ status, label }) {
    const current = invoiceStatuses[status] ?? invoiceStatuses.pending;

    return <Badge variant={current.variant}>{label ?? current.label}</Badge>;
}

export function CashStatusBadge({ status, label }) {
    const current = cashStatuses[status] ?? cashStatuses.closed;

    return <Badge variant={current.variant}>{label ?? current.label}</Badge>;
}
