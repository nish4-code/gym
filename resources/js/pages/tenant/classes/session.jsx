import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import {
    ArrowLeft,
    CalendarCheck,
    CheckCircle2,
    Clock,
    MapPin,
    Pencil,
    Plus,
    UserCheck,
    Users,
    XCircle,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { BookingStatusBadge, ClassSessionStatusBadge } from '@/components/class-status-badge';
import { EmptyState } from '@/components/empty-state';
import { MetricStrip } from '@/components/metric-strip';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatDate, formatDateTime } from '@/lib/format';

function formatTime(value) {
    return new Date(value).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

function toLocalInput(value) {
    if (!value) {
        return '';
    }

    const date = new Date(value);
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);

    return local.toISOString().slice(0, 16);
}

export default function ClassSessionShow({
    session,
    bookings,
    members,
    booking_statuses,
    session_statuses,
    trainers,
    can_manage_classes,
    can_book,
    can_manage_attendance,
}) {
    const [cancelBookingId, setCancelBookingId] = useState(null);
    const [confirmCancel, setConfirmCancel] = useState(false);
    const [bookingOpen, setBookingOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);

    const bookingForm = useForm({
        member_id: '',
        notes: '',
    });

    const sessionForm = useForm({
        trainer_id: session.trainer?.id ?? '',
        room: session.room ?? '',
        starts_at: toLocalInput(session.starts_at),
        capacity: session.capacity,
        status: session.status,
        notes: session.notes ?? '',
    });

    const submitBooking = (event) => {
        event.preventDefault();
        bookingForm.post(`/app/classes/sessions/${session.id}/bookings`, {
            preserveScroll: true,
            onSuccess: () => {
                bookingForm.setData({ member_id: '', notes: '' });
                setBookingOpen(false);
            },
        });
    };

    const updateAttendance = (booking, status) => {
        router.patch(
            `/app/classes/bookings/${booking.id}`,
            { status },
            { preserveScroll: true },
        );
    };

    const cancelBooking = (booking) => {
        router.delete(`/app/classes/bookings/${booking.id}`, {
            preserveScroll: true,
            onFinish: () => setCancelBookingId(null),
        });
    };

    const cancelSession = () => {
        router.delete(`/app/classes/sessions/${session.id}`, {
            preserveScroll: true,
            onFinish: () => setConfirmCancel(false),
        });
    };

    const submitSession = (event) => {
        event.preventDefault();
        sessionForm.patch(`/app/classes/sessions/${session.id}`, {
            preserveScroll: true,
            onSuccess: () => setEditOpen(false),
        });
    };

    const activeBookings = bookings.filter((booking) => booking.status === 'booked' || booking.status === 'attended');
    const attended = bookings.filter((booking) => booking.status === 'attended').length;
    const noShows = bookings.filter((booking) => booking.status === 'no_show').length;

    return (
        <TenantLayout>
            <Head title={`${session.gym_class.name} - ${formatDate(session.date)}`} />

            <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2">
                <Link href="/app/classes">
                    <ArrowLeft className="size-4" />
                    Volver a la agenda
                </Link>
            </Button>

            <PageHeader
                icon={CalendarCheck}
                eyebrow="Sesión programada"
                title={session.gym_class.name}
                description={`${formatDate(session.date)} de ${formatTime(session.starts_at)} a ${formatTime(session.ends_at)} - ${session.trainer?.name ?? 'Sin entrenador'} - ${session.room || 'Sin sala'}`}
                meta={<ClassSessionStatusBadge status={session.status} label={session.status_label} />}
                actions={
                    <>
                        {can_book && session.is_scheduled && (
                            <Button onClick={() => setBookingOpen(true)} disabled={members.length === 0}>
                                <Plus className="size-4" />
                                Nueva reserva
                            </Button>
                        )}
                        {can_manage_classes && (
                            <Button variant="outline" onClick={() => setEditOpen(true)}>
                                <Pencil className="size-4" />
                                Editar sesión
                            </Button>
                        )}
                        {can_manage_classes &&
                            session.is_scheduled &&
                            (confirmCancel ? (
                                <>
                                    <Button variant="destructive" onClick={cancelSession}>
                                        Confirmar cancelación
                                    </Button>
                                    <Button variant="ghost" onClick={() => setConfirmCancel(false)}>
                                        Volver
                                    </Button>
                                </>
                            ) : (
                                <Button variant="outline" onClick={() => setConfirmCancel(true)}>
                                    <XCircle className="size-4" />
                                    Cancelar sesión
                                </Button>
                            ))}
                    </>
                }
            />

            <MetricStrip
                className="mt-6"
                items={[
                    {
                        icon: Users,
                        label: 'Aforo',
                        value: session.capacity,
                        detail: 'Plazas disponibles en la sala',
                    },
                    {
                        icon: UserCheck,
                        label: 'Reservas',
                        value: session.booked_count,
                        detail: `${session.spots_left} plazas libres`,
                        tone: 'success',
                    },
                    {
                        icon: CheckCircle2,
                        label: 'Asistencias',
                        value: attended,
                        detail: `${noShows} ausencias registradas`,
                        tone: 'warning',
                    },
                    {
                        icon: CalendarCheck,
                        label: 'Ocupación',
                        value: `${session.occupancy_percent}%`,
                        detail: 'Reservas sobre el aforo',
                    },
                ]}
            />

            <div className="mt-4 grid gap-4 xl:grid-cols-3">
                <div className="overflow-hidden rounded-xl border bg-card xl:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
                        <div>
                            <p className="flex items-center gap-2 text-sm font-semibold">
                                <Users className="size-4 text-primary" />
                                Reservas
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                {activeBookings.length} reservas activas de {bookings.length} registros.
                            </p>
                        </div>
                        <Badge variant={session.is_full ? 'destructive' : 'success'}>
                            {session.is_full ? 'Aforo completo' : `${session.spots_left} plazas libres`}
                        </Badge>
                    </div>

                    {bookings.length === 0 ? (
                        <div className="p-4">
                            <EmptyState
                                icon={Users}
                                title="Todavía no hay reservas"
                                description={
                                    can_book
                                        ? 'Reserva el primer socio con el boton de la cabecera.'
                                        : 'Las reservas apareceran aquí cuando se registren.'
                                }
                            />
                        </div>
                    ) : (
                        <div className="overflow-x-auto px-4 py-3">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                        <th className="pb-3 pr-4 font-medium">Socio</th>
                                        <th className="pb-3 pr-4 font-medium">Reserva</th>
                                        <th className="pb-3 pr-4 font-medium">Estado</th>
                                        {can_manage_attendance && (
                                            <th className="pb-3 text-right font-medium">Asistencia</th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody>
                                    {bookings.map((booking) => (
                                        <tr key={booking.id} className="border-b last:border-0">
                                            <td className="py-3 pr-4">
                                                <p className="font-medium">{booking.member.full_name}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    {booking.member.document_number}
                                                </p>
                                            </td>
                                            <td className="py-3 pr-4 text-xs text-muted-foreground">
                                                {formatDateTime(booking.booked_at)}
                                                {booking.booked_by && (
                                                    <p className="mt-0.5">Por {booking.booked_by}</p>
                                                )}
                                            </td>
                                            <td className="py-3 pr-4">
                                                <BookingStatusBadge
                                                    status={booking.status}
                                                    label={booking.status_label}
                                                />
                                            </td>
                                            {can_manage_attendance && (
                                                <td className="py-3">
                                                    <div className="flex items-center justify-end gap-2">
                                                        {booking.status !== 'cancelled' && booking.can_update ? (
                                                            <Select
                                                                value={booking.status}
                                                                onChange={(event) =>
                                                                    updateAttendance(booking, event.target.value)
                                                                }
                                                                className="w-36"
                                                            >
                                                                {booking_statuses.map((status) => (
                                                                    <option key={status.value} value={status.value}>
                                                                        {status.label}
                                                                    </option>
                                                                ))}
                                                            </Select>
                                                        ) : null}
                                                        {booking.status !== 'cancelled' && booking.can_cancel ? (
                                                            cancelBookingId === booking.id ? (
                                                                <>
                                                                    <Button
                                                                        variant="destructive"
                                                                        size="sm"
                                                                        onClick={() => cancelBooking(booking)}
                                                                    >
                                                                        Confirmar
                                                                    </Button>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        onClick={() => setCancelBookingId(null)}
                                                                    >
                                                                        No
                                                                    </Button>
                                                                </>
                                                            ) : (
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() => setCancelBookingId(booking.id)}
                                                                >
                                                                    Cancelar
                                                                </Button>
                                                            )
                                                        ) : null}
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                <div className="space-y-4">
                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="border-b px-4 py-3">
                            <p className="flex items-center gap-2 text-sm font-semibold">
                                <CalendarCheck className="size-4 text-primary" />
                                Datos de la sesión
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">Detalles y observaciones.</p>
                        </div>
                        <div className="space-y-3 p-4 text-sm">
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-muted-foreground">Clase</span>
                                <span className="font-medium">{session.gym_class.name}</span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-muted-foreground">Duración</span>
                                <span className="font-medium">{session.gym_class.duration_minutes} min</span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-muted-foreground">Entrenador</span>
                                <span className="font-medium">{session.trainer?.name ?? 'Sin asignar'}</span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-muted-foreground">Sala</span>
                                <span className="flex items-center gap-1.5 font-medium">
                                    <MapPin className="size-3.5 text-muted-foreground" />
                                    {session.room || 'Sin sala'}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-muted-foreground">Horario</span>
                                <span className="flex items-center gap-1.5 font-medium">
                                    <Clock className="size-3.5 text-muted-foreground" />
                                    {formatTime(session.starts_at)} - {formatTime(session.ends_at)}
                                </span>
                            </div>
                            <div>
                                <p className="text-xs uppercase tracking-wide text-muted-foreground">Notas</p>
                                <p className="mt-1 whitespace-pre-line text-muted-foreground">
                                    {session.notes || 'Sin observaciones.'}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <Dialog open={bookingOpen} onOpenChange={setBookingOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Nueva reserva</DialogTitle>
                        <DialogDescription>
                            {session.is_full
                                ? 'La sesión está completa. Amplía el aforo o libera una plaza.'
                                : 'Solo socios activos con membresía vigente.'}
                        </DialogDescription>
                    </DialogHeader>
                    {members.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            No hay socios activos con membresía vigente.
                        </p>
                    ) : (
                        <form onSubmit={submitBooking} className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="booking-member">Socio</Label>
                                <Select
                                    id="booking-member"
                                    value={bookingForm.data.member_id}
                                    onChange={(event) => bookingForm.setData('member_id', event.target.value)}
                                >
                                    <option value="">Selecciona un socio</option>
                                    {members.map((member) => (
                                        <option key={member.id} value={member.id}>
                                            {member.full_name} - {member.document_number}
                                        </option>
                                    ))}
                                </Select>
                                {bookingForm.errors.member_id && (
                                    <p className="text-xs text-destructive">{bookingForm.errors.member_id}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="booking-notes">Notas</Label>
                                <Textarea
                                    id="booking-notes"
                                    value={bookingForm.data.notes}
                                    onChange={(event) => bookingForm.setData('notes', event.target.value)}
                                    placeholder="Opcional"
                                />
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="ghost" onClick={() => setBookingOpen(false)}>
                                    Cancelar
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={bookingForm.processing || session.is_full}
                                >
                                    Reservar plaza
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Editar sesión</DialogTitle>
                        <DialogDescription>Ajusta entrenador, sala, aforo o estado.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitSession} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="session-trainer">Entrenador</Label>
                            <Select
                                id="session-trainer"
                                value={sessionForm.data.trainer_id}
                                onChange={(event) => sessionForm.setData('trainer_id', event.target.value)}
                            >
                                <option value="">Sin asignar</option>
                                {trainers.map((trainer) => (
                                    <option key={trainer.id} value={trainer.id}>
                                        {trainer.name}
                                    </option>
                                ))}
                            </Select>
                            {sessionForm.errors.trainer_id && (
                                <p className="text-xs text-destructive">{sessionForm.errors.trainer_id}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="session-room">Sala</Label>
                            <Input
                                id="session-room"
                                value={sessionForm.data.room}
                                onChange={(event) => sessionForm.setData('room', event.target.value)}
                            />
                            {sessionForm.errors.room && (
                                <p className="text-xs text-destructive">{sessionForm.errors.room}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="session-start">Inicio</Label>
                            <Input
                                id="session-start"
                                type="datetime-local"
                                value={sessionForm.data.starts_at}
                                onChange={(event) => sessionForm.setData('starts_at', event.target.value)}
                            />
                            {sessionForm.errors.starts_at && (
                                <p className="text-xs text-destructive">{sessionForm.errors.starts_at}</p>
                            )}
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="session-capacity">Aforo</Label>
                                <Input
                                    id="session-capacity"
                                    type="number"
                                    min="1"
                                    max="200"
                                    value={sessionForm.data.capacity}
                                    onChange={(event) => sessionForm.setData('capacity', event.target.value)}
                                />
                                {sessionForm.errors.capacity && (
                                    <p className="text-xs text-destructive">{sessionForm.errors.capacity}</p>
                                )}
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="session-status">Estado</Label>
                                <Select
                                    id="session-status"
                                    value={sessionForm.data.status}
                                    onChange={(event) => sessionForm.setData('status', event.target.value)}
                                >
                                    {session_statuses.map((status) => (
                                        <option key={status.value} value={status.value}>
                                            {status.label}
                                        </option>
                                    ))}
                                </Select>
                                {sessionForm.errors.status && (
                                    <p className="text-xs text-destructive">{sessionForm.errors.status}</p>
                                )}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="session-notes">Notas</Label>
                            <Textarea
                                id="session-notes"
                                value={sessionForm.data.notes}
                                onChange={(event) => sessionForm.setData('notes', event.target.value)}
                            />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setEditOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={sessionForm.processing}>
                                Guardar cambios
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </TenantLayout>
    );
}
