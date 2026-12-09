import { Head, Link, router, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import {
    CalendarCheck,
    CalendarDays,
    Clock,
    DoorOpen,
    Dumbbell,
    MapPin,
    Pencil,
    Plus,
    Trash2,
    TrendingUp,
    UserCheck,
    Users,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { ClassSessionStatusBadge } from '@/components/class-status-badge';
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

function localToday() {
    return new Date().toLocaleDateString('en-CA');
}

function nextStart(date) {
    if (date !== localToday()) {
        return `${date}T09:00`;
    }

    const next = new Date(Date.now() + 60 * 60 * 1000);
    const hours = String(next.getHours()).padStart(2, '0');

    return `${date}T${hours}:00`;
}

function dayHeading(date) {
    const today = localToday();
    const tomorrow = new Date(`${today}T00:00:00`);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowValue = tomorrow.toISOString().slice(0, 10);

    if (date === today) {
        return 'Hoy';
    }

    if (date === tomorrowValue) {
        return 'Mañana';
    }

    return formatDate(date);
}

function ErrorText({ children }) {
    if (!children) {
        return null;
    }

    return <p className="text-xs text-destructive">{children}</p>;
}

export default function ClassesIndex({
    sessions,
    classes,
    trainers,
    filters,
    stats,
    can_manage_classes,
    can_view_access,
}) {
    const [classOpen, setClassOpen] = useState(false);
    const [editingClass, setEditingClass] = useState(null);
    const [deleteClassId, setDeleteClassId] = useState(null);
    const [sessionOpen, setSessionOpen] = useState(false);
    const [date, setDate] = useState(filters.date ?? '');
    const [gymClassId, setGymClassId] = useState(filters.gym_class_id ?? '');
    const [trainerId, setTrainerId] = useState(filters.trainer_id ?? '');

    const classForm = useForm({
        name: '',
        description: '',
        duration_minutes: 60,
        capacity: 20,
        is_active: true,
    });

    const sessionForm = useForm({
        gym_class_id: classes[0]?.id ?? '',
        trainer_id: '',
        room: '',
        starts_at: nextStart(filters.date),
        capacity: classes[0]?.capacity ?? 20,
        notes: '',
    });

    useEffect(() => {
        setDate(filters.date ?? '');
        setGymClassId(filters.gym_class_id ?? '');
        setTrainerId(filters.trainer_id ?? '');
        sessionForm.setData('starts_at', nextStart(filters.date));
    }, [filters.date, filters.gym_class_id, filters.trainer_id]);

    const applyFilters = (overrides = {}) => {
        router.get(
            '/app/classes',
            {
                date: overrides.date ?? date,
                gym_class_id: overrides.gym_class_id ?? (gymClassId || undefined),
                trainer_id: overrides.trainer_id ?? (trainerId || undefined),
            },
            { preserveState: true, replace: true },
        );
    };

    const openCreate = () => {
        setEditingClass(null);
        classForm.reset();
        classForm.clearErrors();
        setClassOpen(true);
    };

    const openEdit = (gymClass) => {
        setEditingClass(gymClass);
        classForm.setData({
            name: gymClass.name,
            description: gymClass.description ?? '',
            duration_minutes: gymClass.duration_minutes,
            capacity: gymClass.capacity,
            is_active: gymClass.is_active,
        });
        classForm.clearErrors();
        setClassOpen(true);
    };

    const submitClass = (event) => {
        event.preventDefault();
        const configuration = {
            preserveScroll: true,
            onSuccess: () => {
                setClassOpen(false);
                setEditingClass(null);
            },
        };

        if (editingClass) {
            classForm.patch(`/app/classes/${editingClass.id}`, configuration);
        } else {
            classForm.post('/app/classes', configuration);
        }
    };

    const removeClass = (id) => {
        router.delete(`/app/classes/${id}`, {
            preserveScroll: true,
            onFinish: () => setDeleteClassId(null),
        });
    };

    const openSession = () => {
        sessionForm.setData({
            gym_class_id: classes[0]?.id ?? '',
            trainer_id: '',
            room: '',
            starts_at: nextStart(filters.date),
            capacity: classes[0]?.capacity ?? 20,
            notes: '',
        });
        sessionForm.clearErrors();
        setSessionOpen(true);
    };

    const submitSession = (event) => {
        event.preventDefault();
        sessionForm.post('/app/classes/sessions', {
            preserveScroll: true,
            onSuccess: () => {
                sessionForm.setData('notes', '');
                setSessionOpen(false);
            },
        });
    };

    const changeSessionClass = (id) => {
        const selected = classes.find((gymClass) => gymClass.id === id);
        sessionForm.setData({
            ...sessionForm.data,
            gym_class_id: id,
            capacity: selected?.capacity ?? sessionForm.data.capacity,
        });
    };

    const grouped = sessions.reduce((carry, session) => {
        carry[session.date] = carry[session.date] ?? [];
        carry[session.date].push(session);

        return carry;
    }, {});

    const days = Object.keys(grouped).sort();

    return (
        <TenantLayout>
            <Head title="Clases y horarios" />

            <PageHeader
                icon={CalendarCheck}
                eyebrow="Clases y accesos"
                title="Agenda de clases"
                description="Programa sesiones, controla el aforo y registra las reservas de los socios."
                actions={
                    <>
                        {can_view_access && (
                            <Button variant="outline" asChild>
                                <Link href="/app/access">
                                    <DoorOpen className="size-4" />
                                    Accesos
                                </Link>
                            </Button>
                        )}
                        <Button variant="outline" asChild>
                            <Link href="/app/members">
                                <Users className="size-4" />
                                Socios
                            </Link>
                        </Button>
                        {can_manage_classes && (
                            <>
                                <Button variant="outline" onClick={openCreate}>
                                    <Plus className="size-4" />
                                    Nueva clase
                                </Button>
                                <Button onClick={openSession} disabled={classes.length === 0}>
                                    <CalendarDays className="size-4" />
                                    Programar sesión
                                </Button>
                            </>
                        )}
                    </>
                }
            />

            <MetricStrip
                className="mt-6"
                items={[
                    {
                        icon: CalendarDays,
                        label: 'Sesiones hoy',
                        value: stats.today_sessions,
                        detail: 'Programadas para el día',
                    },
                    {
                        icon: UserCheck,
                        label: 'Reservas hoy',
                        value: stats.today_bookings,
                        detail: `${stats.today_capacity} plazas ofertadas`,
                        tone: 'success',
                    },
                    {
                        icon: TrendingUp,
                        label: 'Ocupación',
                        value: `${stats.occupancy}%`,
                        detail: 'Reservas sobre aforo de hoy',
                        tone: 'warning',
                    },
                    {
                        icon: Dumbbell,
                        label: 'Clases activas',
                        value: stats.active_classes,
                        detail: `${stats.week_sessions} sesiones en la semana`,
                    },
                ]}
            />

            <div className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3">
                <div className="space-y-1.5">
                    <Label htmlFor="filter-date">Semana desde</Label>
                    <Input
                        id="filter-date"
                        type="date"
                        value={date}
                        onChange={(event) => setDate(event.target.value)}
                        className="w-full sm:w-44"
                    />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="filter-class">Clase</Label>
                    <Select
                        id="filter-class"
                        value={gymClassId}
                        onChange={(event) => setGymClassId(event.target.value)}
                        className="w-full sm:w-48"
                    >
                        <option value="">Todas las clases</option>
                        {classes.map((gymClass) => (
                            <option key={gymClass.id} value={gymClass.id}>
                                {gymClass.name}
                            </option>
                        ))}
                    </Select>
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="filter-trainer">Entrenador</Label>
                    <Select
                        id="filter-trainer"
                        value={trainerId}
                        onChange={(event) => setTrainerId(event.target.value)}
                        className="w-full sm:w-48"
                    >
                        <option value="">Todos</option>
                        {trainers.map((trainer) => (
                            <option key={trainer.id} value={trainer.id}>
                                {trainer.name}
                            </option>
                        ))}
                    </Select>
                </div>
                <Button type="button" onClick={() => applyFilters()}>
                    Filtrar
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    onClick={() => applyFilters({ date: localToday(), gym_class_id: '', trainer_id: '' })}
                >
                    Semana actual
                </Button>
                <span className="ml-auto text-xs text-muted-foreground">
                    {formatDate(filters.date)} - {formatDate(filters.week_ends_on)}
                </span>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div>
                        <p className="text-sm font-semibold">Sesiones de la semana</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {sessions.length} sesiones programadas en el rango seleccionado.
                        </p>
                    </div>
                    <Badge variant="outline">{days.length} días con actividad</Badge>
                </div>
                <div className="p-4">
                    {days.length === 0 ? (
                        <EmptyState
                            icon={CalendarDays}
                            title="No hay sesiones en esta semana"
                            description={
                                can_manage_classes
                                    ? 'Programa la primera sesión con el boton de la cabecera.'
                                    : 'Cuando el equipo programe sesiones apareceran aquí.'
                            }
                        />
                    ) : (
                        <div className="space-y-6">
                            {days.map((day) => (
                                <div key={day}>
                                    <div className="mb-3 flex items-center justify-between gap-3">
                                        <div>
                                            <p className="text-sm font-semibold">{dayHeading(day)}</p>
                                            <p className="text-xs text-muted-foreground">{formatDate(day)}</p>
                                        </div>
                                        <Badge variant="outline">{grouped[day].length} sesiones</Badge>
                                    </div>
                                    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                                        {grouped[day].map((session) => (
                                            <div
                                                key={session.id}
                                                className="flex flex-col rounded-lg border bg-background/60 p-4 transition-colors hover:border-primary/40"
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <p className="text-sm font-semibold">{session.gym_class.name}</p>
                                                        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                                                            <Clock className="size-3" />
                                                            {formatTime(session.starts_at)} - {formatTime(session.ends_at)}
                                                        </p>
                                                    </div>
                                                    <ClassSessionStatusBadge
                                                        status={session.status}
                                                        label={session.status_label}
                                                    />
                                                </div>

                                                <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                                                    <p className="flex items-center gap-1.5">
                                                        <UserCheck className="size-3" />
                                                        {session.trainer?.name ?? 'Sin entrenador'}
                                                    </p>
                                                    <p className="flex items-center gap-1.5">
                                                        <MapPin className="size-3" />
                                                        {session.room || 'Sin sala asignada'}
                                                    </p>
                                                </div>

                                                <div className="mt-4">
                                                    <div className="flex items-center justify-between text-xs">
                                                        <span className="text-muted-foreground">Aforo</span>
                                                        <span className="font-medium">
                                                            {session.booked_count} / {session.capacity}
                                                        </span>
                                                    </div>
                                                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                                                        <div
                                                            className={
                                                                session.is_full
                                                                    ? 'h-full rounded-full bg-destructive'
                                                                    : 'h-full rounded-full bg-primary'
                                                            }
                                                            style={{ width: `${session.occupancy_percent}%` }}
                                                        />
                                                    </div>
                                                    <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                                                        <span>{session.spots_left} plazas libres</span>
                                                        <span>{session.occupancy_percent}%</span>
                                                    </div>
                                                </div>

                                                <Button variant="outline" size="sm" className="mt-4" asChild>
                                                    <Link href={`/app/classes/sessions/${session.id}`}>
                                                        Ver sesión
                                                    </Link>
                                                </Button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div>
                        <p className="text-sm font-semibold">Catálogo de clases</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Tipos de clase, duración y aforo por defecto.
                        </p>
                    </div>
                    {can_manage_classes && (
                        <Button variant="outline" size="sm" onClick={openCreate}>
                            <Plus className="size-3.5" />
                            Nueva clase
                        </Button>
                    )}
                </div>

                {classes.length === 0 ? (
                    <div className="p-4">
                        <EmptyState
                            icon={Dumbbell}
                            title="Todavía no hay clases en el catálogo"
                            description="Crea el primer tipo de clase para programar sesiones."
                            action={
                                can_manage_classes && (
                                    <Button size="sm" onClick={openCreate}>
                                        <Plus className="size-4" />
                                        Nueva clase
                                    </Button>
                                )
                            }
                        />
                    </div>
                ) : (
                    <div className="overflow-x-auto px-4 py-3">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <th className="pb-3 pr-4 font-medium">Clase</th>
                                    <th className="pb-3 pr-4 font-medium">Duración</th>
                                    <th className="pb-3 pr-4 font-medium">Aforo</th>
                                    <th className="pb-3 pr-4 font-medium">Sesiones</th>
                                    <th className="pb-3 pr-4 font-medium">Estado</th>
                                    {can_manage_classes && (
                                        <th className="pb-3 text-right font-medium">Acciones</th>
                                    )}
                                </tr>
                            </thead>
                            <tbody>
                                {classes.map((gymClass) => (
                                    <tr key={gymClass.id} className="border-b last:border-0">
                                        <td className="py-3 pr-4">
                                            <p className="font-medium">{gymClass.name}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {gymClass.description || 'Sin descripción'}
                                            </p>
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {gymClass.duration_minutes} min
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">{gymClass.capacity}</td>
                                        <td className="py-3 pr-4 text-muted-foreground">{gymClass.sessions_count}</td>
                                        <td className="py-3 pr-4">
                                            <Badge variant={gymClass.is_active ? 'success' : 'outline'}>
                                                {gymClass.is_active ? 'Activa' : 'Inactiva'}
                                            </Badge>
                                        </td>
                                        {can_manage_classes && (
                                            <td className="py-3">
                                                <div className="flex items-center justify-end gap-2">
                                                    {deleteClassId === gymClass.id ? (
                                                        <>
                                                            <Button
                                                                variant="destructive"
                                                                size="sm"
                                                                onClick={() => removeClass(gymClass.id)}
                                                            >
                                                                Confirmar
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => setDeleteClassId(null)}
                                                            >
                                                                Cancelar
                                                            </Button>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Button
                                                                variant="outline"
                                                                size="icon"
                                                                aria-label={`Editar ${gymClass.name}`}
                                                                title="Editar clase"
                                                                onClick={() => openEdit(gymClass)}
                                                            >
                                                                <Pencil className="size-4" />
                                                            </Button>
                                                            <Button
                                                                variant="outline"
                                                                size="icon"
                                                                aria-label={`Eliminar ${gymClass.name}`}
                                                                title="Eliminar clase"
                                                                onClick={() => setDeleteClassId(gymClass.id)}
                                                            >
                                                                <Trash2 className="size-4" />
                                                            </Button>
                                                        </>
                                                    )}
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

            <p className="mt-4 text-xs text-muted-foreground">
                Última actualización {formatDateTime(new Date().toISOString())}.
            </p>

            <Dialog open={classOpen} onOpenChange={setClassOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{editingClass ? `Editar ${editingClass.name}` : 'Nueva clase'}</DialogTitle>
                        <DialogDescription>
                            Define el nombre, la duración y el aforo por defecto de la clase.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitClass} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="class-name">Nombre</Label>
                                <Input
                                    id="class-name"
                                    value={classForm.data.name}
                                    onChange={(event) => classForm.setData('name', event.target.value)}
                                    placeholder="Spinning"
                                />
                                <ErrorText>{classForm.errors.name}</ErrorText>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="class-description">Descripción</Label>
                                <Input
                                    id="class-description"
                                    value={classForm.data.description}
                                    onChange={(event) => classForm.setData('description', event.target.value)}
                                    placeholder="Opcional"
                                />
                                <ErrorText>{classForm.errors.description}</ErrorText>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="class-duration">Duración (minutos)</Label>
                                <Input
                                    id="class-duration"
                                    type="number"
                                    min="15"
                                    max="240"
                                    value={classForm.data.duration_minutes}
                                    onChange={(event) => classForm.setData('duration_minutes', event.target.value)}
                                />
                                <ErrorText>{classForm.errors.duration_minutes}</ErrorText>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="class-capacity">Aforo por defecto</Label>
                                <Input
                                    id="class-capacity"
                                    type="number"
                                    min="1"
                                    max="200"
                                    value={classForm.data.capacity}
                                    onChange={(event) => classForm.setData('capacity', event.target.value)}
                                />
                                <ErrorText>{classForm.errors.capacity}</ErrorText>
                            </div>
                        </div>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                className="size-4 accent-primary"
                                checked={classForm.data.is_active}
                                onChange={(event) => classForm.setData('is_active', event.target.checked)}
                            />
                            Clase activa
                        </label>
                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setClassOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={classForm.processing}>
                                {editingClass ? 'Guardar cambios' : 'Crear clase'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={sessionOpen} onOpenChange={setSessionOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Programar sesión</DialogTitle>
                        <DialogDescription>La duración se toma del catálogo de la clase.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitSession} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="session-class">Clase</Label>
                            <Select
                                id="session-class"
                                value={sessionForm.data.gym_class_id}
                                onChange={(event) => changeSessionClass(event.target.value)}
                            >
                                {classes.map((gymClass) => (
                                    <option key={gymClass.id} value={gymClass.id}>
                                        {gymClass.name}
                                    </option>
                                ))}
                            </Select>
                            <ErrorText>{sessionForm.errors.gym_class_id}</ErrorText>
                        </div>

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
                            <ErrorText>{sessionForm.errors.trainer_id}</ErrorText>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="session-start">Inicio</Label>
                            <Input
                                id="session-start"
                                type="datetime-local"
                                value={sessionForm.data.starts_at}
                                onChange={(event) => sessionForm.setData('starts_at', event.target.value)}
                            />
                            <ErrorText>{sessionForm.errors.starts_at}</ErrorText>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="session-room">Sala</Label>
                                <Input
                                    id="session-room"
                                    value={sessionForm.data.room}
                                    onChange={(event) => sessionForm.setData('room', event.target.value)}
                                    placeholder="Sala 1"
                                />
                                <ErrorText>{sessionForm.errors.room}</ErrorText>
                            </div>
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
                                <ErrorText>{sessionForm.errors.capacity}</ErrorText>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="session-notes">Notas</Label>
                            <Textarea
                                id="session-notes"
                                value={sessionForm.data.notes}
                                onChange={(event) => sessionForm.setData('notes', event.target.value)}
                                placeholder="Sustituciones u observaciones"
                            />
                            <ErrorText>{sessionForm.errors.notes}</ErrorText>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setSessionOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={sessionForm.processing}>
                                Programar sesión
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </TenantLayout>
    );
}
