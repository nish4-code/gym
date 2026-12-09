import { Head, Link, router, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import {
    AlertTriangle,
    ArrowLeft,
    CalendarClock,
    CalendarDays,
    Check,
    ChevronLeft,
    ChevronRight,
    Clock,
    CreditCard,
    History,
    Mail,
    MapPin,
    Pencil,
    Phone,
    Plus,
    Receipt,
    ShieldAlert,
    Trash2,
    User,
    UserCheck,
    X,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { MemberStatusBadge, MembershipStatusBadge } from '@/components/member-status-badge';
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
import { addDays, formatCurrency, formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

const weekdayLabels = ['Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab', 'Dom'];

const dayStatusMeta = {
    attended: {
        label: 'Asistio',
        badge: 'success',
        cell: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300',
    },
    missed: {
        label: 'Falto',
        badge: 'destructive',
        cell: 'border-rose-500/30 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:text-rose-300',
    },
    denied: {
        label: 'Denegado',
        badge: 'destructive',
        cell: 'border-amber-500/40 bg-amber-500/15 text-amber-700 hover:bg-amber-500/25 dark:text-amber-300',
    },
    upcoming: {
        label: 'Proximo',
        badge: 'outline',
        cell: 'border-border bg-background text-muted-foreground hover:bg-accent',
    },
    no_plan: {
        label: 'Sin plan',
        badge: 'outline',
        cell: 'border-transparent bg-muted/35 text-muted-foreground/60 hover:bg-muted/60',
    },
};

function AttendanceCalendarCard({ memberId, calendar }) {
    const days = calendar?.days ?? [];
    const defaultDay =
        days.find((day) => day.is_today) ??
        [...days].reverse().find((day) => day.entries.length > 0) ??
        days[0] ??
        null;

    const [selectedDate, setSelectedDate] = useState(defaultDay?.date ?? null);

    useEffect(() => {
        const nextDefault =
            days.find((day) => day.is_today) ??
            [...days].reverse().find((day) => day.entries.length > 0) ??
            days[0] ??
            null;
        setSelectedDate(nextDefault?.date ?? null);
    }, [calendar?.month]);

    if (!calendar) {
        return null;
    }

    const leadingBlanks = days.length > 0 ? Math.max(0, days[0].weekday - 1) : 0;
    const selectedDay = days.find((day) => day.date === selectedDate) ?? defaultDay;
    const selectedMeta = selectedDay ? dayStatusMeta[selectedDay.status] : null;

    const changeMonth = (month) => {
        router.get(`/app/members/${memberId}`, { month }, { preserveScroll: true, preserveState: true });
    };

    return (
        <div className="overflow-hidden rounded-xl border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
                <div>
                    <p className="flex items-center gap-2 text-sm font-semibold">
                        <CalendarDays className="size-4 text-primary" />
                        Calendario de asistencia
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        Revisa que dias asistio y cuales falto teniendo plan vigente. Haz clic en cualquier dia para ver
                        el detalle.
                    </p>
                </div>

                <div className="flex items-center gap-1.5">
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="size-8"
                        onClick={() => changeMonth(calendar.prev_month)}
                        aria-label="Mes anterior"
                    >
                        <ChevronLeft className="size-4" />
                    </Button>
                    <span className="min-w-36 text-center text-sm font-medium">{calendar.month_label}</span>
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="size-8"
                        onClick={() => changeMonth(calendar.next_month)}
                        aria-label="Mes siguiente"
                    >
                        <ChevronRight className="size-4" />
                    </Button>
                    {calendar.month !== calendar.current_month && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-xs"
                            onClick={() => changeMonth(calendar.current_month)}
                        >
                            Hoy
                        </Button>
                    )}
                </div>
            </div>

            <div className="space-y-4 p-4">
                <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/8 px-3 py-2">
                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Asistio</p>
                        <p className="mt-0.5 text-lg font-semibold text-emerald-700 dark:text-emerald-300">
                            {calendar.stats.attended_days}{' '}
                            <span className="text-xs font-normal">
                                {calendar.stats.attended_days === 1 ? 'dia' : 'dias'}
                            </span>
                        </p>
                    </div>
                    <div className="rounded-lg border border-rose-500/25 bg-rose-500/8 px-3 py-2">
                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Falto (con plan)</p>
                        <p className="mt-0.5 text-lg font-semibold text-rose-700 dark:text-rose-300">
                            {calendar.stats.missed_days}{' '}
                            <span className="text-xs font-normal">
                                {calendar.stats.missed_days === 1 ? 'dia' : 'dias'}
                            </span>
                        </p>
                    </div>
                    <div className="rounded-lg border bg-muted/30 px-3 py-2">
                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Asistencia</p>
                        <p className="mt-0.5 text-lg font-semibold">{calendar.stats.attendance_rate}%</p>
                    </div>
                </div>

                <div>
                    <div className="mb-1.5 grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                        {weekdayLabels.map((label) => (
                            <div key={label} className="py-1">
                                {label}
                            </div>
                        ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1.5">
                        {Array.from({ length: leadingBlanks }).map((_, index) => (
                            <div key={`blank-${index}`} className="h-12" />
                        ))}

                        {days.map((day) => {
                            const meta = dayStatusMeta[day.status] ?? dayStatusMeta.upcoming;
                            const isSelected = selectedDay?.date === day.date;

                            return (
                                <button
                                    key={day.date}
                                    type="button"
                                    onClick={() => setSelectedDate(day.date)}
                                    className={cn(
                                        'relative flex h-12 flex-col items-center justify-center rounded-lg border text-xs font-medium transition-all',
                                        meta.cell,
                                        day.is_today && 'ring-2 ring-primary ring-offset-1 ring-offset-background',
                                        isSelected && 'outline-2 outline-foreground/70',
                                    )}
                                >
                                    <span>{day.day}</span>
                                    <span className="mt-0.5 flex items-center gap-0.5 text-[10px]">
                                        {day.status === 'attended' && <Check className="size-3" />}
                                        {day.status === 'missed' && <X className="size-3" />}
                                        {day.status === 'denied' && <ShieldAlert className="size-3" />}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                        <span className="size-2.5 rounded-sm bg-emerald-500/60" />
                        Asistio
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="size-2.5 rounded-sm bg-rose-500/60" />
                        Falto (con plan)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="size-2.5 rounded-sm bg-amber-500/60" />
                        Denegado
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="size-2.5 rounded-sm bg-muted" />
                        Sin plan
                    </span>
                </div>

                {selectedDay && (
                    <div className="rounded-lg border bg-muted/20 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-semibold">{formatDate(selectedDay.date)}</p>
                            {selectedMeta && <Badge variant={selectedMeta.badge}>{selectedMeta.label}</Badge>}
                        </div>

                        {selectedDay.entries.length > 0 ? (
                            <div className="mt-2.5 divide-y rounded-md border bg-background">
                                {selectedDay.entries.map((entry) => (
                                    <div
                                        key={entry.id}
                                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                                    >
                                        <div className="flex items-center gap-2">
                                            <Clock className="size-3.5 text-muted-foreground" />
                                            <span className="font-mono font-medium">{entry.time}</span>
                                            <Badge variant="outline">{entry.direction_label}</Badge>
                                            <span className="text-muted-foreground">{entry.method_label}</span>
                                            {entry.class_name && (
                                                <span className="text-muted-foreground">· {entry.class_name}</span>
                                            )}
                                        </div>
                                        <span
                                            className={
                                                entry.granted
                                                    ? 'font-medium text-emerald-600 dark:text-emerald-400'
                                                    : 'font-medium text-destructive'
                                            }
                                        >
                                            {entry.granted ? 'Permitido' : entry.reason || 'Denegado'}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="mt-1.5 text-xs text-muted-foreground">
                                {selectedDay.status === 'missed'
                                    ? 'No registro asistencia este dia pese a tener membresia vigente.'
                                    : selectedDay.status === 'no_plan'
                                      ? 'El cliente no tenia membresia vigente en esta fecha.'
                                      : 'Sin registros de asistencia en esta fecha.'}
                            </p>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

function DataRow({ icon: Icon, label, value }) {
    return (
        <div className="flex items-start gap-3">
            <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-4" />
            </div>
            <div className="min-w-0">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
                <p className="truncate text-sm font-medium">{value || 'Sin dato'}</p>
            </div>
        </div>
    );
}

export default function MemberShow({
    member,
    current_membership,
    history,
    attendance_calendar,
    plans,
    can_update,
    can_delete,
    can_manage_memberships,
    can_manage_plans,
    can_view_billing,
    default_starts_on,
}) {
    const [deleteConfirm, setDeleteConfirm] = useState(false);
    const [cancelConfirm, setCancelConfirm] = useState(false);
    const [membershipOpen, setMembershipOpen] = useState(false);

    const form = useForm({
        membership_plan_id: plans[0]?.id ?? '',
        starts_on: default_starts_on,
        notes: '',
    });

    const selectedPlan = plans.find((plan) => plan.id === form.data.membership_plan_id);
    const expectedEnd = selectedPlan ? addDays(form.data.starts_on, selectedPlan.duration_days) : null;

    const assignMembership = (event) => {
        event.preventDefault();
        form.post(`/app/members/${member.id}/memberships`, {
            preserveScroll: true,
            onSuccess: () => {
                form.reset('notes');
                setMembershipOpen(false);
            },
        });
    };

    const cancelMembership = () => {
        router.delete(`/app/members/${member.id}/memberships/${current_membership.id}`, {
            preserveScroll: true,
            onFinish: () => setCancelConfirm(false),
        });
    };

    const removeMember = () => {
        router.delete(`/app/members/${member.id}`);
    };

    return (
        <TenantLayout>
            <Head title={member.full_name} />

            <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2">
                <Link href="/app/members">
                    <ArrowLeft className="size-4" />
                    Volver a clientes
                </Link>
            </Button>

            <PageHeader
                icon={User}
                eyebrow="Ficha del cliente"
                title={member.full_name}
                description={`${member.document_type_label} ${member.document_number}${member.email ? ` - ${member.email}` : ''}`}
                meta={<MemberStatusBadge status={member.status} label={member.status_label} />}
                actions={
                    <>
                        {can_view_billing && (
                            <Button variant="outline" asChild>
                                <Link href={`/app/invoices?member_id=${member.id}`}>
                                    <Receipt className="size-4" />
                                    Recibos
                                </Link>
                            </Button>
                        )}
                        {can_update && (
                            <Button variant="outline" asChild>
                                <Link href={`/app/members/${member.id}/edit`}>
                                    <Pencil className="size-4" />
                                    Editar
                                </Link>
                            </Button>
                        )}
                        {can_manage_memberships && plans.length > 0 && (
                            <Button onClick={() => setMembershipOpen(true)}>
                                <Plus className="size-4" />
                                Nueva membresia
                            </Button>
                        )}
                        {can_delete &&
                            (deleteConfirm ? (
                                <>
                                    <Button variant="destructive" onClick={removeMember}>
                                        Confirmar baja
                                    </Button>
                                    <Button variant="ghost" onClick={() => setDeleteConfirm(false)}>
                                        Cancelar
                                    </Button>
                                </>
                            ) : (
                                <Button variant="outline" onClick={() => setDeleteConfirm(true)}>
                                    <Trash2 className="size-4" />
                                    Dar de baja
                                </Button>
                            ))}
                    </>
                }
            />

            <MetricStrip
                className="mt-6"
                items={[
                    {
                        icon: UserCheck,
                        label: 'Estado',
                        value: member.status_label,
                        detail: `Alta ${formatDate(member.joined_at)}`,
                    },
                    {
                        icon: CreditCard,
                        label: 'Plan actual',
                        value: current_membership?.plan_name ?? 'Sin membresia',
                        detail: current_membership
                            ? formatCurrency(current_membership.price_cents)
                            : 'Asigna un plan',
                    },
                    {
                        icon: CalendarClock,
                        label: 'Vencimiento',
                        value: current_membership ? formatDate(current_membership.ends_on) : 'Sin fecha',
                        detail: current_membership
                            ? `Desde ${formatDate(current_membership.starts_on)}`
                            : 'Sin periodo activo',
                        tone: 'warning',
                    },
                    {
                        icon: CalendarDays,
                        label: 'Dias restantes',
                        value: current_membership ? current_membership.days_left : 0,
                        detail: current_membership ? 'Hasta el vencimiento' : 'Sin membresia vigente',
                        tone: 'success',
                    },
                ]}
            />

            <div className="mt-4 grid gap-4 xl:grid-cols-3">
                <div className="space-y-4 xl:col-span-2">
                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
                            <div>
                                <p className="flex items-center gap-2 text-sm font-semibold">
                                    <CreditCard className="size-4 text-primary" />
                                    Membresia actual
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    Periodo vigente o ultima membresia registrada.
                                </p>
                            </div>
                            {current_membership && (
                                <MembershipStatusBadge
                                    status={current_membership.status}
                                    label={current_membership.status_label}
                                />
                            )}
                        </div>
                        <div className="p-4">
                            {current_membership ? (
                                <div className="space-y-4">
                                    <dl className="grid gap-3 sm:grid-cols-3">
                                        <div className="rounded-lg border bg-muted/30 p-3">
                                            <dt className="text-xs text-muted-foreground">Plan</dt>
                                            <dd className="mt-1 text-sm font-medium">
                                                {current_membership.plan_name}
                                            </dd>
                                        </div>
                                        <div className="rounded-lg border bg-muted/30 p-3">
                                            <dt className="text-xs text-muted-foreground">Inicio</dt>
                                            <dd className="mt-1 text-sm font-medium">
                                                {formatDate(current_membership.starts_on)}
                                            </dd>
                                        </div>
                                        <div className="rounded-lg border bg-muted/30 p-3">
                                            <dt className="text-xs text-muted-foreground">Fin</dt>
                                            <dd className="mt-1 text-sm font-medium">
                                                {formatDate(current_membership.ends_on)}
                                            </dd>
                                        </div>
                                    </dl>

                                    {can_manage_memberships &&
                                        (cancelConfirm ? (
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Button variant="destructive" size="sm" onClick={cancelMembership}>
                                                    Confirmar cancelacion
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => setCancelConfirm(false)}
                                                >
                                                    Volver
                                                </Button>
                                            </div>
                                        ) : (
                                            <Button variant="outline" size="sm" onClick={() => setCancelConfirm(true)}>
                                                <Trash2 className="size-3.5" />
                                                Cancelar membresia
                                            </Button>
                                        ))}
                                </div>
                            ) : (
                                <EmptyState
                                    icon={CreditCard}
                                    title="El socio no tiene una membresia vigente"
                                    description={
                                        can_manage_memberships && plans.length > 0
                                            ? 'Asigna una nueva membresia desde el boton de la cabecera.'
                                            : 'Cuando se asigne una membresia aparecera aqui.'
                                    }
                                />
                            )}
                        </div>
                    </div>

                    <AttendanceCalendarCard memberId={member.id} calendar={attendance_calendar} />

                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                            <div>
                                <p className="flex items-center gap-2 text-sm font-semibold">
                                    <History className="size-4 text-primary" />
                                    Historial de membresias
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    Todas las membresias registradas para este cliente.
                                </p>
                            </div>
                            <span className="text-xs text-muted-foreground">{history.length} registros</span>
                        </div>

                        {history.length === 0 ? (
                            <div className="p-4">
                                <EmptyState
                                    icon={History}
                                    title="Todavia no hay membresias registradas"
                                    description="Las membresias asignadas se listaran en este historial."
                                />
                            </div>
                        ) : (
                            <div className="overflow-x-auto px-4 py-3">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                            <th className="pb-3 pr-4 font-medium">Plan</th>
                                            <th className="pb-3 pr-4 font-medium">Inicio</th>
                                            <th className="pb-3 pr-4 font-medium">Fin</th>
                                            <th className="pb-3 pr-4 font-medium">Importe</th>
                                            <th className="pb-3 font-medium">Estado</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {history.map((item) => (
                                            <tr key={item.id} className="border-b last:border-0">
                                                <td className="py-3 pr-4 font-medium">{item.plan_name}</td>
                                                <td className="py-3 pr-4 text-muted-foreground">
                                                    {formatDate(item.starts_on)}
                                                </td>
                                                <td className="py-3 pr-4 text-muted-foreground">
                                                    {formatDate(item.ends_on)}
                                                </td>
                                                <td className="py-3 pr-4 text-muted-foreground">
                                                    {formatCurrency(item.price_cents)}
                                                </td>
                                                <td className="py-3">
                                                    <MembershipStatusBadge
                                                        status={item.status}
                                                        label={item.status_label}
                                                    />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>

                <div className="space-y-4">
                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="border-b px-4 py-3">
                            <p className="text-sm font-semibold">Contacto</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Datos para avisos y comunicacion.
                            </p>
                        </div>
                        <div className="space-y-4 p-4">
                            <DataRow icon={Mail} label="Correo" value={member.email} />
                            <DataRow icon={Phone} label="Telefono" value={member.phone} />
                            <DataRow icon={MapPin} label="Direccion" value={member.address} />
                            <DataRow
                                icon={CalendarDays}
                                label="Nacimiento"
                                value={member.birthdate ? formatDate(member.birthdate) : null}
                            />
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="border-b px-4 py-3">
                            <p className="text-sm font-semibold">Emergencia</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">Contacto en caso de incidencia.</p>
                        </div>
                        <div className="space-y-4 p-4">
                            <DataRow
                                icon={AlertTriangle}
                                label="Persona"
                                value={member.emergency_contact_name}
                            />
                            <DataRow
                                icon={Phone}
                                label="Telefono"
                                value={member.emergency_contact_phone}
                            />
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="border-b px-4 py-3">
                            <p className="text-sm font-semibold">Notas internas</p>
                        </div>
                        <div className="p-4">
                            <p className="whitespace-pre-line text-sm text-muted-foreground">
                                {member.notes || 'Sin notas registradas.'}
                            </p>
                        </div>
                    </div>

                    <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
                        <p className="flex items-center gap-2 font-medium text-foreground">
                            <CalendarClock className="size-4 text-primary" />
                            Registro
                        </p>
                        <p className="mt-2">
                            Alta el {formatDate(member.joined_at)}. Ficha creada el {formatDate(member.created_at)}.
                        </p>
                    </div>
                </div>
            </div>

            <Dialog open={membershipOpen} onOpenChange={setMembershipOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Nueva membresia</DialogTitle>
                        <DialogDescription>
                            Alta o renovacion con el plan y la fecha de inicio.
                        </DialogDescription>
                    </DialogHeader>
                    {plans.length === 0 ? (
                        <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                            No hay planes activos.{' '}
                            {can_manage_plans && (
                                <Link href="/app/membership-plans" className="font-medium text-primary">
                                    Crea un plan de membresia
                                </Link>
                            )}
                        </div>
                    ) : (
                        <form onSubmit={assignMembership} className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="membership_plan_id">Plan</Label>
                                <Select
                                    id="membership_plan_id"
                                    value={form.data.membership_plan_id}
                                    onChange={(event) =>
                                        form.setData('membership_plan_id', event.target.value)
                                    }
                                >
                                    {plans.map((plan) => (
                                        <option key={plan.id} value={plan.id}>
                                            {plan.name} - {formatCurrency(plan.price_cents)} / {plan.duration_days}{' '}
                                            dias
                                        </option>
                                    ))}
                                </Select>
                                {form.errors.membership_plan_id && (
                                    <p className="text-xs text-destructive">{form.errors.membership_plan_id}</p>
                                )}
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="starts_on">Fecha de inicio</Label>
                                    <Input
                                        id="starts_on"
                                        type="date"
                                        value={form.data.starts_on}
                                        onChange={(event) => form.setData('starts_on', event.target.value)}
                                    />
                                    {form.errors.starts_on && (
                                        <p className="text-xs text-destructive">{form.errors.starts_on}</p>
                                    )}
                                </div>

                                <div className="space-y-2">
                                    <Label>Fin estimado</Label>
                                    <div className="flex h-9 items-center rounded-md border bg-muted/40 px-3 text-sm">
                                        {expectedEnd ? formatDate(expectedEnd) : 'Sin fecha'}
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="notes">Notas</Label>
                                <Textarea
                                    id="notes"
                                    value={form.data.notes}
                                    onChange={(event) => form.setData('notes', event.target.value)}
                                    placeholder="Observaciones de la membresia"
                                />
                                {form.errors.notes && (
                                    <p className="text-xs text-destructive">{form.errors.notes}</p>
                                )}
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="ghost" onClick={() => setMembershipOpen(false)}>
                                    Cancelar
                                </Button>
                                <Button type="submit" disabled={form.processing}>
                                    <Plus className="size-4" />
                                    Asignar membresia
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
        </TenantLayout>
    );
}
