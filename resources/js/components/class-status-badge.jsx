import { Badge } from '@/components/ui/badge';

const sessionStatuses = {
    scheduled: { label: 'Programada', variant: 'success' },
    cancelled: { label: 'Cancelada', variant: 'destructive' },
    completed: { label: 'Completada', variant: 'outline' },
};

const bookingStatuses = {
    booked: { label: 'Reservada', variant: 'warning' },
    attended: { label: 'Asistio', variant: 'success' },
    no_show: { label: 'No asistio', variant: 'destructive' },
    cancelled: { label: 'Cancelada', variant: 'outline' },
};

export function ClassSessionStatusBadge({ status, label }) {
    const current = sessionStatuses[status] ?? sessionStatuses.scheduled;

    return <Badge variant={current.variant}>{label ?? current.label}</Badge>;
}

export function BookingStatusBadge({ status, label }) {
    const current = bookingStatuses[status] ?? bookingStatuses.booked;

    return <Badge variant={current.variant}>{label ?? current.label}</Badge>;
}

export function AccessResultBadge({ granted, label }) {
    return (
        <Badge variant={granted ? 'success' : 'destructive'}>
            {label ?? (granted ? 'Permitido' : 'Denegado')}
        </Badge>
    );
}
