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
    RefreshCw,
    ShieldAlert,
    ShieldBan,
    ShieldCheck,
    Trash2,
    User,
    UserCheck,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { MemberStatusBadge, MembershipStatusBadge } from '@/components/member-status-badge';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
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
        label: 'Próximo',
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
                        Revisa que días asistio y cuales falto teniendo plan vigente. Haz clic en cualquier día para ver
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
                                {calendar.stats.attended_days === 1 ? 'día' : 'días'}
                            </span>
                        </p>
                    </div>
                    <div className="rounded-lg border border-rose-500/25 bg-rose-500/8 px-3 py-2">
                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Falto (con plan)</p>
                        <p className="mt-0.5 text-lg font-semibold text-rose-700 dark:text-rose-300">
                            {calendar.stats.missed_days}{' '}
                            <span className="text-xs font-normal">
                                {calendar.stats.missed_days === 1 ? 'día' : 'días'}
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
                                    ? 'No registro asistencia este día pese a tener membresía vigente.'
                                    : selectedDay.status === 'no_plan'
                                      ? 'El cliente no tenía membresía vigente en esta fecha.'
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
    last_membership,
    history,
    attendance_calendar,
    plans,
    companion_candidates,
    can_update,
    can_delete,
    can_manage_memberships,
    can_manage_plans,
    can_view_billing,
    default_starts_on,
}) {
    const [deleteConfirm, setDeleteConfirm] = useState(false);
    const [cancelConfirm, setCancelConfirm] = useState(false);
    const [blockConfirm, setBlockConfirm] = useState(false);
    const [activeSection, setActiveSection] = useState('membership');
    const [membershipOpen, setMembershipOpen] = useState(false);
    const [companionSlots, setCompanionSlots] = useState([]);

    const previousPlan = last_membership
        ? plans.find((plan) => plan.id === last_membership.membership_plan_id) ?? null
        : null;

    const form = useForm({
        membership_plan_id: previousPlan?.id ?? plans[0]?.id ?? '',
        starts_on: default_starts_on,
        notes: '',
        companion_member_ids: [],
        new_companions: [],
    });

    const selectedPlan = plans.find((plan) => plan.id === form.data.membership_plan_id);
    const expectedEnd = selectedPlan ? addDays(form.data.starts_on, selectedPlan.duration_days) : null;
    const maxCompanions = Math.max(0, (selectedPlan?.included_members ?? 1) - 1);

    const buildEmptySlots = (count) =>
        Array.from({ length: count }, () => ({
            mode: 'existing',
            member_id: '',
            first_name: '',
            last_name: '',
            document_number: '',
            phone: '',
        }));

    const openRenewModal = (planId = null) => {
        const targetPlanId = planId ?? previousPlan?.id ?? plans[0]?.id ?? '';
        const targetPlan = plans.find((plan) => plan.id === targetPlanId);
        const slotsCount = Math.max(0, (targetPlan?.included_members ?? 1) - 1);

        form.clearErrors();
        form.setData({
            membership_plan_id: targetPlanId,
            starts_on: default_starts_on,
            notes: '',
            companion_member_ids: [],
            new_companions: [],
        });
        setCompanionSlots(buildEmptySlots(slotsCount));
        setMembershipOpen(true);
    };

    const selectPlanInModal = (plan) => {
        const slotsCount = Math.max(0, (plan.included_members ?? 1) - 1);
        form.setData({
            ...form.data,
            membership_plan_id: plan.id,
            companion_member_ids: [],
            new_companions: [],
        });
        setCompanionSlots(buildEmptySlots(slotsCount));
    };

    const updateCompanionSlot = (slotIndex, patch) => {
        setCompanionSlots((current) =>
            current.map((slot, index) => (index === slotIndex ? { ...slot, ...patch } : slot)),
        );
    };

    const quickRenewSamePlan = () => {
        if (!previousPlan) {
            openRenewModal();
            return;
        }

        router.post(
            `/app/members/${member.id}/memberships`,
            {
                membership_plan_id: previousPlan.id,
                starts_on: default_starts_on,
                notes: 'Renovación rápida del plan anterior',
            },
            { preserveScroll: true },
        );
    };

    const assignMembership = (event) => {
        event.preventDefault();

        const companionIds = companionSlots
            .filter((slot) => slot.mode === 'existing' && slot.member_id)
            .map((slot) => slot.member_id);

        const newCompanions = companionSlots
            .filter(
                (slot) =>
                    slot.mode === 'new' &&
                    (slot.first_name.trim() || slot.last_name.trim() || slot.document_number.trim()),
            )
            .map((slot) => ({
                first_name: slot.first_name.trim(),
                last_name: slot.last_name.trim(),
                document_number: slot.document_number.trim(),
                phone: slot.phone.trim() || null,
            }));

        form.transform((data) => ({
            membership_plan_id: data.membership_plan_id,
            starts_on: data.starts_on,
            notes: data.notes,
            companion_member_ids: companionIds,
            new_companions: newCompanions,
        }));

        form.post(`/app/members/${member.id}/memberships`, {
            preserveScroll: true,
            onSuccess: () => {
                form.reset('notes');
                setCompanionSlots([]);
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

    const toggleBlockMember = () => {
        router.patch(
            `/app/members/${member.id}/toggle-block`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setBlockConfirm(false),
            },
        );
    };

    const initials = (member.full_name || 'CL')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase();

    return (
        <TenantLayout>
            <Head title={member.full_name} />

            <div className="mb-3">
                <Link
                    href="/app/members"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-3.5" />
                    Volver a clientes
                </Link>
            </div>

            <div className="overflow-hidden rounded-2xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-5">
                    <div className="flex min-w-0 items-center gap-3.5">
                        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-base font-bold text-primary">
                            {initials}
                        </div>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="truncate text-xl font-semibold tracking-tight">{member.full_name}</h1>
                                <MemberStatusBadge status={member.status} label={member.status_label} />
                            </div>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                {[
                                    member.access_code ? `#${member.access_code}` : null,
                                    `${member.document_type_label} ${member.document_number}`,
                                    member.phone || null,
                                    member.email || null,
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {can_manage_memberships && plans.length > 0 && (
                            <Button size="sm" onClick={() => openRenewModal()}>
                                <RefreshCw className="size-4" />
                                {current_membership || last_membership ? 'Renovar plan' : 'Asignar plan'}
                            </Button>
                        )}
                        {can_view_billing && (
                            <Button variant="outline" size="sm" asChild>
                                <Link href={`/app/invoices?member_id=${member.id}`}>
                                    <Receipt className="size-4" />
                                    Recibos
                                </Link>
                            </Button>
                        )}
                        {can_update && (
                            <>
                                <Button variant="outline" size="icon" asChild>
                                    <Link
                                        href={`/app/members/${member.id}/edit`}
                                        aria-label="Editar cliente"
                                        title="Editar cliente"
                                    >
                                        <Pencil className="size-4" />
                                    </Link>
                                </Button>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    onClick={() => setBlockConfirm(true)}
                                    aria-label={member.status === 'active' ? 'Bloquear acceso' : 'Desbloquear acceso'}
                                    title={
                                        member.status === 'active'
                                            ? 'Bloquear acceso en asistencia'
                                            : 'Desbloquear acceso en asistencia'
                                    }
                                >
                                    {member.status === 'active' ? (
                                        <ShieldBan className="size-4 text-amber-600 dark:text-amber-400" />
                                    ) : (
                                        <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                                    )}
                                </Button>
                            </>
                        )}
                        {can_delete && (
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={() => setDeleteConfirm(true)}
                                aria-label="Dar de baja al cliente"
                                title="Dar de baja al cliente"
                            >
                                <Trash2 className="size-4 text-destructive" />
                            </Button>
                        )}
                    </div>
                </div>

                {member.pending_balance_cents > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-destructive/20 bg-destructive/5 px-5 py-2.5">
                        <div className="flex items-center gap-2 text-xs font-medium text-destructive">
                            <AlertTriangle className="size-4 shrink-0" />
                            <span>Saldo pendiente: {formatCurrency(member.pending_balance_cents)}</span>
                        </div>
                        {can_view_billing && (
                            <Button size="sm" variant="destructive" asChild>
                                <Link href={`/app/invoices?member_id=${member.id}`}>Cobrar ahora</Link>
                            </Button>
                        )}
                    </div>
                )}

                <div className="flex gap-1 border-t px-5">
                    {[
                        { id: 'membership', label: 'Resumen' },
                        { id: 'attendance', label: 'Asistencia' },
                        { id: 'history', label: `Historial (${history.length})` },
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveSection(tab.id)}
                            className={cn(
                                'relative px-3.5 py-3 text-xs font-medium transition-colors',
                                activeSection === tab.id
                                    ? 'text-foreground'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            {tab.label}
                            {activeSection === tab.id && (
                                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" />
                            )}
                        </button>
                    ))}
                </div>
            </div>

            {activeSection === 'membership' && (
                <div className="mt-5 grid gap-4 lg:grid-cols-12">
                    <div className="overflow-hidden rounded-xl border bg-card lg:col-span-7">
                        <div className="flex items-center justify-between gap-3 border-b px-5 py-3.5">
                            <div className="flex items-center gap-2">
                                <CreditCard className="size-4 text-primary" />
                                <p className="text-sm font-semibold">Suscripción actual</p>
                                {current_membership && (
                                    <MembershipStatusBadge
                                        status={current_membership.status}
                                        label={current_membership.status_label}
                                    />
                                )}
                            </div>
                            {current_membership && can_manage_memberships && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 text-xs text-muted-foreground hover:text-destructive"
                                    onClick={() => setCancelConfirm(true)}
                                >
                                    <Trash2 className="size-3.5" />
                                    Anular
                                </Button>
                            )}
                        </div>
                        <div className="p-5">
                            {current_membership ? (
                                <div className="space-y-4">
                                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                                        <div>
                                            <p className="text-lg font-semibold">{current_membership.plan_name}</p>
                                            <p className="text-xs text-muted-foreground">
                                                Del {formatDate(current_membership.starts_on)} al{' '}
                                                {formatDate(current_membership.ends_on)}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-lg font-bold">
                                                {formatCurrency(current_membership.price_cents)}
                                            </p>
                                            <p className="text-xs font-medium text-primary">
                                                {current_membership.days_left}{' '}
                                                {current_membership.days_left === 1 ? 'día restante' : 'días restantes'}
                                            </p>
                                        </div>
                                    </div>

                                    {current_membership.covered_by && (
                                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3.5 py-2.5 text-xs">
                                            <div className="flex items-center gap-2">
                                                <Users className="size-4 text-primary" />
                                                <span>
                                                    Promoción pagada por{' '}
                                                    <Link
                                                        href={`/app/members/${current_membership.covered_by.id}`}
                                                        className="font-semibold text-primary hover:underline"
                                                    >
                                                        {current_membership.covered_by.full_name}
                                                    </Link>
                                                </span>
                                            </div>
                                            <Badge variant="outline">Pago compartido</Badge>
                                        </div>
                                    )}

                                    {current_membership.companions?.length > 0 && (
                                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3.5 py-2.5 text-xs">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <Users className="size-4 text-primary" />
                                                <span>Comparte promoción con:</span>
                                                {current_membership.companions.map((companion, index) => (
                                                    <span key={companion.id}>
                                                        {index > 0 && ', '}
                                                        <Link
                                                            href={`/app/members/${companion.id}`}
                                                            className="font-semibold text-primary hover:underline"
                                                        >
                                                            {companion.full_name}
                                                        </Link>
                                                    </span>
                                                ))}
                                            </div>
                                            <Badge variant="outline">Pago único</Badge>
                                        </div>
                                    )}

                                    {can_manage_memberships && current_membership.days_left <= 7 && plans.length > 0 && (
                                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3.5">
                                            <div>
                                                <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                                                    Próxima a vencer
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    Renueva desde el {formatDate(default_starts_on)} sin perder días.
                                                </p>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                {previousPlan && (
                                                    <Button size="sm" onClick={quickRenewSamePlan}>
                                                        <RefreshCw className="size-3.5" />
                                                        Renovar {previousPlan.name}
                                                    </Button>
                                                )}
                                                <Button size="sm" variant="outline" onClick={() => openRenewModal()}>
                                                    Otro plan
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : last_membership ? (
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <div>
                                            <p className="text-sm font-semibold text-destructive">Suscripción vencida</p>
                                            <p className="text-xs text-muted-foreground">
                                                Último plan: <strong className="text-foreground">{last_membership.plan_name}</strong> ·
                                                Venció el {formatDate(last_membership.ends_on)}.
                                            </p>
                                        </div>
                                        <Badge variant="destructive">Vencida</Badge>
                                    </div>
                                    {can_manage_memberships && plans.length > 0 && (
                                        <div className="flex flex-wrap gap-2 pt-1">
                                            {previousPlan && (
                                                <Button size="sm" onClick={quickRenewSamePlan}>
                                                    <RefreshCw className="size-3.5" />
                                                    Renovar {previousPlan.name} ({formatCurrency(previousPlan.price_cents)})
                                                </Button>
                                            )}
                                            <Button size="sm" variant="outline" onClick={() => openRenewModal()}>
                                                Escoger otro plan
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <EmptyState
                                    icon={CreditCard}
                                    title="Sin membresía vigente"
                                    description="Usa el botón superior para asignar un plan a este cliente."
                                />
                            )}
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-xl border bg-card lg:col-span-5">
                        <div className="border-b px-5 py-3.5">
                            <p className="text-sm font-semibold">Información personal</p>
                        </div>
                        <dl className="divide-y px-5 text-sm">
                            <div className="flex items-center justify-between gap-3 py-3">
                                <dt className="text-xs text-muted-foreground">Documento</dt>
                                <dd className="font-medium">
                                    {member.document_type_label} {member.document_number}
                                </dd>
                            </div>
                            <div className="flex items-center justify-between gap-3 py-3">
                                <dt className="text-xs text-muted-foreground">Teléfono</dt>
                                <dd className="font-medium">{member.phone || '-'}</dd>
                            </div>
                            <div className="flex items-center justify-between gap-3 py-3">
                                <dt className="text-xs text-muted-foreground">Correo</dt>
                                <dd className="truncate font-medium">{member.email || '-'}</dd>
                            </div>
                            {member.address && (
                                <div className="flex items-center justify-between gap-3 py-3">
                                    <dt className="text-xs text-muted-foreground">Dirección</dt>
                                    <dd className="truncate font-medium">{member.address}</dd>
                                </div>
                            )}
                            {member.birthdate && (
                                <div className="flex items-center justify-between gap-3 py-3">
                                    <dt className="text-xs text-muted-foreground">Nacimiento</dt>
                                    <dd className="font-medium">{formatDate(member.birthdate)}</dd>
                                </div>
                            )}
                            {(member.emergency_contact_name || member.emergency_contact_phone) && (
                                <div className="flex items-center justify-between gap-3 py-3">
                                    <dt className="text-xs text-muted-foreground">Emergencia</dt>
                                    <dd className="truncate font-medium">
                                        {[member.emergency_contact_name, member.emergency_contact_phone]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </dd>
                                </div>
                            )}
                            <div className="flex items-center justify-between gap-3 py-3">
                                <dt className="text-xs text-muted-foreground">Fecha de registro</dt>
                                <dd className="font-medium">{formatDate(member.joined_at)}</dd>
                            </div>
                            {member.notes && (
                                <div className="py-3">
                                    <dt className="text-xs text-muted-foreground">Observaciones</dt>
                                    <dd className="mt-1 whitespace-pre-line text-xs text-foreground">{member.notes}</dd>
                                </div>
                            )}
                        </dl>
                    </div>
                </div>
            )}

            {activeSection === 'attendance' && (
                <div className="mt-5">
                    <AttendanceCalendarCard memberId={member.id} calendar={attendance_calendar} />
                </div>
            )}

            {activeSection === 'history' && (
                <div className="mt-5 overflow-hidden rounded-xl border bg-card">
                    <div className="flex items-center justify-between gap-2 border-b px-5 py-3.5">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <History className="size-4 text-primary" />
                            Historial de membresías
                        </p>
                        <Badge variant="outline">{history.length} registros</Badge>
                    </div>

                    {history.length === 0 ? (
                        <div className="p-4">
                            <EmptyState
                                icon={History}
                                title="Todavía no hay membresías registradas"
                                description="Las membresías asignadas aparecerán aquí."
                            />
                        </div>
                    ) : (
                        <div className="overflow-x-auto px-5 py-3">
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
            )}

            <Dialog open={membershipOpen} onOpenChange={setMembershipOpen}>
                <DialogContent className="sm:max-w-3xl">
                    <DialogHeader>
                        <DialogTitle>
                            {current_membership || last_membership ? 'Renovar suscripción' : 'Asignar plan'}
                        </DialogTitle>
                        <DialogDescription>
                            Elige un plan. En promociones 2x1 puedes elegir un cliente existente o registrar al
                            acompañante aquí mismo con un único pago.
                        </DialogDescription>
                    </DialogHeader>
                    {plans.length === 0 ? (
                        <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                            No hay planes activos.{' '}
                            {can_manage_plans && (
                                <Link href="/app/membership-plans" className="font-medium text-primary">
                                    Crea un plan de membresía
                                </Link>
                            )}
                        </div>
                    ) : (
                        <form onSubmit={assignMembership} className="space-y-4">
                            <div className="space-y-1.5">
                                <Label>Selecciona un plan</Label>
                                <div className="grid gap-2 sm:grid-cols-3">
                                    {plans.map((plan) => {
                                        const active = form.data.membership_plan_id === plan.id;
                                        const isPrevious = previousPlan?.id === plan.id;

                                        return (
                                            <button
                                                key={plan.id}
                                                type="button"
                                                onClick={() => selectPlanInModal(plan)}
                                                className={cn(
                                                    'flex flex-col justify-between rounded-xl border p-3 text-left transition-all',
                                                    active
                                                        ? 'border-primary bg-primary/10 ring-1 ring-primary'
                                                        : 'bg-background hover:bg-accent/50',
                                                )}
                                            >
                                                <div className="flex items-start justify-between gap-1.5">
                                                    <p className="truncate text-sm font-semibold">{plan.name}</p>
                                                    <div className="flex shrink-0 gap-1">
                                                        {(plan.included_members ?? 1) > 1 && (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-primary/40 px-1.5 py-0 text-[10px] text-primary"
                                                            >
                                                                {plan.included_members}x1
                                                            </Badge>
                                                        )}
                                                        {isPrevious && (
                                                            <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                                                                Anterior
                                                            </Badge>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="mt-1.5 flex items-baseline gap-1">
                                                    <span className="text-base font-bold">
                                                        {formatCurrency(plan.price_cents)}
                                                    </span>
                                                    <span className="text-xs text-muted-foreground">
                                                        / {plan.duration_days}d
                                                    </span>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                                {form.errors.membership_plan_id && (
                                    <p className="text-xs text-destructive">{form.errors.membership_plan_id}</p>
                                )}
                            </div>

                            {maxCompanions > 0 && (
                                <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-3.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <p className="text-sm font-semibold">
                                                Promoción {selectedPlan.included_members}x1 · Acompañante incluido
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                Un solo pago de {formatCurrency(selectedPlan.price_cents)} cubre a ambos
                                                clientes. Al cobrar el recibo quedan pagados los dos.
                                            </p>
                                        </div>
                                        <Badge variant="outline" className="border-primary/40 text-primary">
                                            Pago único
                                        </Badge>
                                    </div>

                                    {companionSlots.map((slot, slotIndex) => (
                                        <div key={slotIndex} className="space-y-2.5 rounded-lg border bg-background p-3">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="text-xs font-semibold text-muted-foreground">
                                                    Acompañante {slotIndex + 1} (opcional)
                                                </span>
                                                <div className="inline-flex rounded-md border bg-muted/40 p-0.5 text-xs">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            updateCompanionSlot(slotIndex, { mode: 'existing' })
                                                        }
                                                        className={cn(
                                                            'rounded px-2.5 py-1 font-medium transition-colors',
                                                            slot.mode === 'existing'
                                                                ? 'bg-background text-foreground shadow-xs'
                                                                : 'text-muted-foreground hover:text-foreground',
                                                        )}
                                                    >
                                                        Cliente existente
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => updateCompanionSlot(slotIndex, { mode: 'new' })}
                                                        className={cn(
                                                            'inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors',
                                                            slot.mode === 'new'
                                                                ? 'bg-background text-foreground shadow-xs'
                                                                : 'text-muted-foreground hover:text-foreground',
                                                        )}
                                                    >
                                                        <UserPlus className="size-3" />
                                                        Registrar nuevo
                                                    </button>
                                                </div>
                                            </div>

                                            {slot.mode === 'existing' ? (
                                                <Select
                                                    value={slot.member_id}
                                                    onChange={(event) =>
                                                        updateCompanionSlot(slotIndex, {
                                                            member_id: event.target.value,
                                                        })
                                                    }
                                                >
                                                    <option value="">Sin acompañante</option>
                                                    {(companion_candidates ?? []).map((candidate) => (
                                                        <option key={candidate.id} value={candidate.id}>
                                                            {candidate.full_name} - {candidate.document_number}
                                                        </option>
                                                    ))}
                                                </Select>
                                            ) : (
                                                <div className="grid gap-2 sm:grid-cols-4">
                                                    <Input
                                                        placeholder="Nombre *"
                                                        value={slot.first_name}
                                                        onChange={(event) =>
                                                            updateCompanionSlot(slotIndex, {
                                                                first_name: event.target.value,
                                                            })
                                                        }
                                                    />
                                                    <Input
                                                        placeholder="Apellidos *"
                                                        value={slot.last_name}
                                                        onChange={(event) =>
                                                            updateCompanionSlot(slotIndex, {
                                                                last_name: event.target.value,
                                                            })
                                                        }
                                                    />
                                                    <Input
                                                        placeholder="DNI *"
                                                        value={slot.document_number}
                                                        onChange={(event) =>
                                                            updateCompanionSlot(slotIndex, {
                                                                document_number: event.target.value,
                                                            })
                                                        }
                                                    />
                                                    <Input
                                                        placeholder="Teléfono"
                                                        value={slot.phone}
                                                        onChange={(event) =>
                                                            updateCompanionSlot(slotIndex, {
                                                                phone: event.target.value,
                                                            })
                                                        }
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    ))}

                                    {(form.errors.companion_member_ids ||
                                        form.errors['companion_member_ids.0'] ||
                                        form.errors.new_companions ||
                                        form.errors['new_companions.0.first_name'] ||
                                        form.errors['new_companions.0.last_name'] ||
                                        form.errors['new_companions.0.document_number']) && (
                                        <p className="text-xs text-destructive">
                                            {form.errors.companion_member_ids ||
                                                form.errors['companion_member_ids.0'] ||
                                                form.errors.new_companions ||
                                                form.errors['new_companions.0.first_name'] ||
                                                form.errors['new_companions.0.last_name'] ||
                                                form.errors['new_companions.0.document_number']}
                                        </p>
                                    )}
                                </div>
                            )}

                            <div className="grid gap-3 sm:grid-cols-3">
                                <div className="space-y-1.5">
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

                                <div className="space-y-1.5">
                                    <Label>Vencimiento estimado</Label>
                                    <div className="flex h-9 items-center rounded-md border bg-muted/40 px-3 text-sm font-medium">
                                        {expectedEnd ? formatDate(expectedEnd) : 'Sin fecha'}
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="notes">Notas (opcional)</Label>
                                    <Input
                                        id="notes"
                                        value={form.data.notes}
                                        onChange={(event) => form.setData('notes', event.target.value)}
                                        placeholder="Observaciones"
                                    />
                                </div>
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="ghost" onClick={() => setMembershipOpen(false)}>
                                    Cancelar
                                </Button>
                                <Button type="submit" disabled={form.processing}>
                                    <RefreshCw className="size-4" />
                                    {current_membership || last_membership
                                        ? 'Confirmar renovación'
                                        : 'Asignar membresía'}
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
            <ConfirmDialog
                open={blockConfirm}
                onOpenChange={setBlockConfirm}
                title={member.status === 'active' ? 'Bloquear acceso del cliente' : 'Desbloquear acceso del cliente'}
                description={
                    member.status === 'active'
                        ? `¿Bloquear a ${member.full_name}? Seguirá visible en el sistema con su historial y deudas, pero Asistencia le denegará el ingreso hasta que lo desbloquees.`
                        : `¿Volver a habilitar el acceso al gimnasio para ${member.full_name}?`
                }
                confirmLabel={member.status === 'active' ? 'Sí, bloquear acceso' : 'Sí, desbloquear'}
                variant={member.status === 'active' ? 'destructive' : 'default'}
                onConfirm={toggleBlockMember}
            />

            <ConfirmDialog
                open={deleteConfirm}
                onOpenChange={setDeleteConfirm}
                title={`Dar de baja a ${member.full_name}`}
                description="El cliente dejara de aparecer en el listado activo y no podra ingresar al gimnasio. Deseas continuar?"
                confirmLabel="Si, dar de baja"
                onConfirm={removeMember}
            />

            <ConfirmDialog
                open={cancelConfirm}
                onOpenChange={setCancelConfirm}
                title="Cancelar membresia vigente"
                description="Se cancelara el plan actual del cliente y su recibo pendiente (si no tiene pagos). Deseas continuar?"
                confirmLabel="Si, cancelar membresia"
                onConfirm={cancelMembership}
            />
        </TenantLayout>
    );
}
