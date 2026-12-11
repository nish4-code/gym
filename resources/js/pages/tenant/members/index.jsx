import { Head, Link, router, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { useDebouncedSearch } from '@/hooks/use-debounce';
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    Banknote,
    CalendarClock,
    Check,
    Clock,
    CreditCard,
    Download,
    Eye,
    IdCard,
    MessageCircle,
    Pencil,
    Phone,
    Search,
    UserCheck,
    UserPlus,
    Users,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { MemberStatusBadge } from '@/components/member-status-badge';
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

const genderOptions = [
    { value: 'unspecified', label: 'Sin especificar' },
    { value: 'female', label: 'Femenino' },
    { value: 'male', label: 'Masculino' },
    { value: 'other', label: 'Otro' },
];

const wizardSteps = [
    { id: 1, label: 'Datos basicos', icon: IdCard },
    { id: 2, label: 'Membresía', icon: CalendarClock },
    { id: 3, label: 'Adicionales', icon: Phone },
];

const stepFieldMap = {
    1: ['first_name', 'last_name', 'document_type', 'document_number', 'phone', 'email'],
    2: [
        'membership_plan_id',
        'starts_on',
        'status',
        'joined_at',
        'companion_member_ids',
        'companion_member_ids.0',
        'new_companions',
        'new_companions.0.first_name',
        'new_companions.0.last_name',
        'new_companions.0.document_number',
    ],
    3: ['birthdate', 'gender', 'address', 'emergency_contact_name', 'emergency_contact_phone', 'notes'],
};

function FieldError({ message }) {
    if (!message) {
        return null;
    }

    return <p className="text-xs text-destructive">{message}</p>;
}

function Pagination({ links }) {
    if (links.length <= 3) {
        return null;
    }

    return (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-1">
            {links.map((link, index) => {
                const label = link.label.replace(/&laquo;|&raquo;/g, '').trim();

                if (!link.url) {
                    return (
                        <span key={index} className="rounded-md px-3 py-1.5 text-sm text-muted-foreground/50">
                            {label}
                        </span>
                    );
                }

                return (
                    <Link
                        key={index}
                        href={link.url}
                        preserveScroll
                        className={
                            link.active
                                ? 'rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground'
                                : 'rounded-md border px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground'
                        }
                    >
                        {label}
                    </Link>
                );
            })}
        </div>
    );
}

function Stepper({ currentStep, onSelectStep }) {
    return (
        <div className="grid grid-cols-3 gap-2 rounded-lg border bg-muted/30 p-1.5">
            {wizardSteps.map((step) => {
                const isActive = currentStep === step.id;
                const isCompleted = currentStep > step.id;

                return (
                    <button
                        key={step.id}
                        type="button"
                        onClick={() => onSelectStep(step.id)}
                        className={cn(
                            'flex items-center justify-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium transition-colors',
                            isActive
                                ? 'bg-background text-foreground shadow-xs'
                                : isCompleted
                                  ? 'text-foreground hover:bg-background/60'
                                  : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        <span
                            className={cn(
                                'flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                                isActive
                                    ? 'bg-primary text-primary-foreground'
                                    : isCompleted
                                      ? 'bg-primary/15 text-primary'
                                      : 'bg-muted text-muted-foreground',
                            )}
                        >
                            {isCompleted ? <Check className="size-3" /> : step.id}
                        </span>
                        <span className="truncate">{step.label}</span>
                    </button>
                );
            })}
        </div>
    );
}

function formatAttendance(member) {
    if (!member.last_attended_at) {
        return 'Sin asistencias';
    }

    if (member.days_since_attendance === 0) {
        return 'Hoy';
    }

    if (member.days_since_attendance === 1) {
        return 'Ayer';
    }

    return `Hace ${member.days_since_attendance} días`;
}

function buildWhatsappUrl(member) {
    const digits = (member.phone ?? '').replace(/\D/g, '');

    if (!digits) {
        return null;
    }

    const phone = digits.length === 9 ? `51${digits}` : digits;

    let text = `Hola ${member.first_name}, te escribimos del gimnasio para saludarte y saber como vas con tus entrenamientos.`;

    if (member.is_expiring_soon && member.current_membership) {
        text = `Hola ${member.first_name}, te recordamos que tu plan ${member.current_membership.plan_name} vence el ${formatDate(member.current_membership.ends_on)}. Avísanos si deseas renovarlo a tiempo.`;
    } else if (!member.current_membership) {
        text = `Hola ${member.first_name}, notamos que tu membresía no está vigente. Tenemos planes disponibles para que retomes tus entrenamientos cuando gustes.`;
    } else if (member.is_absent_3_days) {
        text = `Hola ${member.first_name}, hace varios días que no te vemos entrenar. Te esperamos en el gimnasio para retomar tu rutina.`;
    }

    return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export default function MembersIndex({
    members,
    filters,
    statuses,
    documentTypes,
    plans,
    companion_candidates,
    today,
    usage,
    retention,
    can_create,
    can_manage_plans,
}) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [status, setStatus] = useState(filters.status ?? '');
    const [segment, setSegment] = useState(filters.segment ?? '');
    const [createOpen, setCreateOpen] = useState(false);
    const [step, setStep] = useState(1);
    const [companionSlots, setCompanionSlots] = useState([]);
    const percent = usage.limit ? Math.min(100, Math.round((usage.total / usage.limit) * 100)) : 0;

    const form = useForm({
        first_name: '',
        last_name: '',
        document_type: documentTypes[0]?.value ?? 'dni',
        document_number: '',
        email: '',
        phone: '',
        birthdate: '',
        gender: 'unspecified',
        address: '',
        emergency_contact_name: '',
        emergency_contact_phone: '',
        notes: '',
        status: 'active',
        joined_at: today,
        membership_plan_id: '',
        starts_on: today,
    });

    const selectedPlan = plans?.find((plan) => plan.id === form.data.membership_plan_id) ?? null;
    const maxCompanions = Math.max(0, (selectedPlan?.included_members ?? 1) - 1);

    const buildCompanionSlots = (count) =>
        Array.from({ length: count }, () => ({
            mode: 'new',
            member_id: '',
            first_name: '',
            last_name: '',
            document_number: '',
            phone: '',
        }));

    const handlePlanChange = (planId) => {
        form.setData('membership_plan_id', planId);
        const plan = plans?.find((item) => item.id === planId);
        const count = Math.max(0, (plan?.included_members ?? 1) - 1);
        setCompanionSlots(buildCompanionSlots(count));
    };

    const updateCompanionSlot = (slotIndex, patch) => {
        setCompanionSlots((current) =>
            current.map((slot, index) => (index === slotIndex ? { ...slot, ...patch } : slot)),
        );
    };

    useEffect(() => {
        setSearch(filters.search ?? '');
        setStatus(filters.status ?? '');
        setSegment(filters.segment ?? '');
    }, [filters.search, filters.status, filters.segment]);

    const applyFilters = (next = {}) => {
        router.get(
            '/app/members',
            {
                search: next.search ?? search,
                status: next.status ?? status,
                segment: next.segment ?? segment,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    useDebouncedSearch(search, filters.search, (value) => applyFilters({ search: value }));

    const openCreate = () => {
        form.reset();
        form.clearErrors();
        setCompanionSlots([]);
        setStep(1);
        setCreateOpen(true);
    };

    const validateStepOne = () => {
        const missing = {};

        if (!form.data.first_name.trim()) {
            missing.first_name = 'Ingresa el nombre del cliente.';
        }

        if (!form.data.last_name.trim()) {
            missing.last_name = 'Ingresa los apellidos del cliente.';
        }

        if (!form.data.document_number.trim()) {
            missing.document_number = 'Ingresa el número de documento.';
        }

        if (Object.keys(missing).length > 0) {
            form.setError(missing);
            return false;
        }

        form.clearErrors('first_name', 'last_name', 'document_number');
        return true;
    };

    const goToStep = (target) => {
        if (target > 1 && step === 1 && !validateStepOne()) {
            return;
        }

        setStep(target);
    };

    const submit = (event) => {
        event.preventDefault();

        if (!validateStepOne()) {
            setStep(1);
            return;
        }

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
            ...data,
            starts_on: data.membership_plan_id ? data.starts_on : null,
            companion_member_ids: companionIds,
            new_companions: newCompanions,
        }));

        form.post('/app/members', {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                setCompanionSlots([]);
                setStep(1);
                setCreateOpen(false);
            },
            onError: (errors) => {
                const keys = Object.keys(errors);

                for (const stepNumber of [1, 2, 3]) {
                    if (keys.some((key) => stepFieldMap[stepNumber].includes(key))) {
                        setStep(stepNumber);
                        break;
                    }
                }
            },
        });
    };

    return (
        <TenantLayout>
            <Head title="Clientes" />

            <PageHeader
                icon={Users}
                eyebrow="Clientes y membresías"
                title="Clientes del gimnasio"
                description="Personas inscritas que entrenan en el gimnasio: registro, contacto, membresía activa y renovaciones."
                actions={
                    <>
                        <Button variant="outline" asChild>
                            <a
                                href={`/app/members/export?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}&segment=${encodeURIComponent(segment)}`}
                            >
                                <Download className="size-4" />
                                Exportar
                            </a>
                        </Button>
                        {can_create ? (
                            <Button onClick={openCreate}>
                                <UserPlus className="size-4" />
                                Nuevo cliente
                            </Button>
                        ) : (
                            <Button disabled>
                                <UserPlus className="size-4" />
                                Limite del plan alcanzado
                            </Button>
                        )}
                    </>
                }
            />

            <div className="mt-5 flex flex-wrap items-center gap-2">
                {[
                    { value: '', label: 'Todos', count: usage.total, icon: Users },
                    {
                        value: 'absent_3_days',
                        label: '3+ días sin asistir',
                        count: retention?.absent_3_days ?? 0,
                        icon: AlertTriangle,
                    },
                    {
                        value: 'expiring_soon',
                        label: 'Proximos a vencer',
                        count: retention?.expiring_soon ?? 0,
                        icon: Clock,
                    },
                    {
                        value: 'expired',
                        label: 'Sin plan vigente',
                        count: retention?.expired ?? 0,
                        icon: CalendarClock,
                    },
                    {
                        value: 'active_recent',
                        label: 'Asistencia reciente',
                        count: retention?.active_recent ?? 0,
                        icon: UserCheck,
                    },
                    {
                        value: 'with_debt',
                        label: 'Con deuda',
                        count: retention?.with_debt ?? 0,
                        icon: CreditCard,
                    },
                ].map((item) => {
                    const Icon = item.icon;
                    const active = segment === item.value;

                    return (
                        <button
                            key={item.value || 'all'}
                            type="button"
                            onClick={() => {
                                setSegment(item.value);
                                applyFilters({ segment: item.value });
                            }}
                            className={cn(
                                'inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                                active
                                    ? 'border-primary bg-primary/10 text-primary'
                                    : 'bg-card text-muted-foreground hover:bg-accent hover:text-foreground',
                            )}
                        >
                            <Icon className="size-3.5" />
                            <span>{item.label}</span>
                            <span
                                className={cn(
                                    'rounded-full px-1.5 py-0.5 text-[11px] font-semibold',
                                    active ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
                                )}
                            >
                                {item.count}
                            </span>
                        </button>
                    );
                })}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
                <form
                    className="relative min-w-56 flex-1"
                    onSubmit={(event) => {
                        event.preventDefault();
                        applyFilters();
                    }}
                >
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Buscar cliente por código, nombre, documento, correo o descripción"
                        className="pl-9"
                    />
                </form>
                <Select
                    value={status}
                    onChange={(event) => {
                        setStatus(event.target.value);
                        applyFilters({ status: event.target.value });
                    }}
                    className="w-full sm:w-52"
                >
                    <option value="">Todos los estados</option>
                    {statuses.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))}
                </Select>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div>
                        <p className="text-sm font-semibold">Listado de clientes</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {members.total} {members.total === 1 ? 'cliente registrado' : 'clientes registrados'}.
                        </p>
                    </div>
                    <Badge variant="outline">{members.per_page} por página</Badge>
                </div>

                {members.data.length === 0 ? (
                    <div className="p-4">
                        <div className="rounded-lg border border-dashed p-10 text-center">
                            <p className="text-sm font-medium">No hay clientes que coincidan con el filtro.</p>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Registra un nuevo cliente o ajusta los filtros de búsqueda.
                            </p>
                        </div>
                    </div>
                ) : (
                    <div className="overflow-x-auto px-4 py-3">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <th className="pb-3 pr-4 font-medium">Cliente</th>
                                    <th className="pb-3 pr-4 font-medium">Documento</th>
                                    <th className="pb-3 pr-4 font-medium">Estado</th>
                                    <th className="pb-3 pr-4 font-medium">Vigencia del plan</th>
                                    <th className="pb-3 pr-4 font-medium">Última asistencia</th>
                                    <th className="pb-3 text-right font-medium">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {members.data.map((member) => (
                                    <tr
                                        key={member.id}
                                        className={cn(
                                            'border-b last:border-0 transition-colors',
                                            member.pending_balance_cents > 0
                                                ? 'bg-rose-500/5'
                                                : member.is_expiring_soon
                                                  ? 'bg-amber-500/8'
                                                  : '',
                                        )}
                                    >
                                        <td className="py-3 pr-4">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {member.access_code && (
                                                    <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                                                        #{member.access_code}
                                                    </span>
                                                )}
                                                <p className="font-medium">{member.full_name}</p>
                                                {member.pending_balance_cents > 0 && (
                                                    <Badge variant="destructive">
                                                        Debe {formatCurrency(member.pending_balance_cents)}
                                                    </Badge>
                                                )}
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                {member.email ?? member.phone ?? 'Sin contacto'}
                                            </p>
                                            {member.notes && (
                                                <p
                                                    className="mt-0.5 max-w-xs truncate text-xs text-muted-foreground/90"
                                                    title={member.notes}
                                                >
                                                    {member.notes}
                                                </p>
                                            )}
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {member.document_type_label} {member.document_number}
                                        </td>
                                        <td className="py-3 pr-4">
                                            <MemberStatusBadge status={member.status} label={member.status_label} />
                                        </td>
                                        <td className="py-3 pr-4">
                                            {member.current_membership ? (
                                                <div className="space-y-1">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <p className="font-medium">
                                                            {member.current_membership.plan_name}
                                                        </p>
                                                        {member.is_expiring_soon && (
                                                            <Badge
                                                                variant={
                                                                    member.current_membership.days_left <= 2
                                                                        ? 'destructive'
                                                                        : 'warning'
                                                                }
                                                            >
                                                                {member.current_membership.days_left === 0
                                                                    ? 'Vence hoy'
                                                                    : `Vence en ${member.current_membership.days_left}d`}
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-muted-foreground">
                                                        Vence {formatDate(member.current_membership.ends_on)}
                                                    </p>
                                                </div>
                                            ) : (
                                                <Badge variant="destructive">Sin plan vigente</Badge>
                                            )}
                                        </td>
                                        <td className="py-3 pr-4">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="text-xs font-medium text-foreground">
                                                    {formatAttendance(member)}
                                                </span>
                                                {member.is_absent_3_days && (
                                                    <Badge variant="warning">Retención</Badge>
                                                )}
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                Registro {formatDate(member.joined_at)}
                                            </p>
                                        </td>
                                        <td className="py-3">
                                            <div className="flex justify-end gap-1.5">
                                                {member.pending_balance_cents > 0 ? (
                                                    <Button size="icon" asChild>
                                                        <Link
                                                            href={`/app/invoices?member_id=${member.id}`}
                                                            aria-label={`Cobrar saldo pendiente de ${member.full_name}`}
                                                            title="Cobrar saldo pendiente"
                                                        >
                                                            <Banknote className="size-4" />
                                                        </Link>
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        variant="outline"
                                                        size="icon"
                                                        disabled
                                                        aria-label="Sin saldo pendiente"
                                                        title="Sin saldo pendiente"
                                                    >
                                                        <Banknote className="size-4" />
                                                    </Button>
                                                )}
                                                {buildWhatsappUrl(member) ? (
                                                    <Button variant="outline" size="icon" asChild>
                                                        <a
                                                            href={buildWhatsappUrl(member)}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            aria-label={`Contactar por WhatsApp a ${member.full_name}`}
                                                            title="Enviar mensaje por WhatsApp"
                                                        >
                                                            <MessageCircle className="size-4 text-emerald-600 dark:text-emerald-400" />
                                                        </a>
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        variant="outline"
                                                        size="icon"
                                                        disabled
                                                        aria-label="Sin teléfono registrado"
                                                        title="Sin teléfono registrado"
                                                    >
                                                        <MessageCircle className="size-4" />
                                                    </Button>
                                                )}
                                                <Button variant="outline" size="icon" asChild>
                                                    <Link
                                                        href={`/app/members/${member.id}`}
                                                        aria-label={`Ver ${member.full_name}`}
                                                        title={
                                                            member.is_expiring_soon || !member.current_membership
                                                                ? 'Ver y renovar'
                                                                : 'Ver detalle'
                                                        }
                                                    >
                                                        <Eye className="size-4" />
                                                    </Link>
                                                </Button>
                                                {member.can_update ? (
                                                    <Button variant="outline" size="icon" asChild>
                                                        <Link
                                                            href={`/app/members/${member.id}/edit`}
                                                            aria-label={`Editar ${member.full_name}`}
                                                            title="Editar cliente"
                                                        >
                                                            <Pencil className="size-4" />
                                                        </Link>
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        variant="outline"
                                                        size="icon"
                                                        disabled
                                                        aria-label="Sin permiso para editar"
                                                        title="Sin permiso para editar"
                                                    >
                                                        <Pencil className="size-4" />
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <Pagination links={members.links} />
                    </div>
                )}
            </div>

            {!can_create && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-4 text-sm">
                    <div className="flex items-center gap-2">
                        <CalendarClock className="size-4 text-primary" />
                        <span>
                            El plan actual permite {usage.limit} clientes. Amplía el plan para registrar más clientes.
                        </span>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                        <Link href="/app">
                            Ir al panel
                            <ArrowRight className="size-3.5" />
                        </Link>
                    </Button>
                </div>
            )}

            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent className="sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle>Nuevo cliente</DialogTitle>
                        <DialogDescription>
                            Paso {step} de {wizardSteps.length}: completa los datos esenciales y guarda cuando quieras.
                        </DialogDescription>
                    </DialogHeader>

                    <Stepper currentStep={step} onSelectStep={goToStep} />

                    <form onSubmit={submit} className="space-y-5">
                        {form.errors.plan && (
                            <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                                {form.errors.plan}
                            </div>
                        )}

                        {step === 1 && (
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="first_name">Nombre *</Label>
                                    <Input
                                        id="first_name"
                                        value={form.data.first_name}
                                        onChange={(event) => form.setData('first_name', event.target.value)}
                                        placeholder="Laura"
                                    />
                                    <FieldError message={form.errors.first_name} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="last_name">Apellidos *</Label>
                                    <Input
                                        id="last_name"
                                        value={form.data.last_name}
                                        onChange={(event) => form.setData('last_name', event.target.value)}
                                        placeholder="Sanchez"
                                    />
                                    <FieldError message={form.errors.last_name} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="document_type">Tipo de documento *</Label>
                                    <Select
                                        id="document_type"
                                        value={form.data.document_type}
                                        onChange={(event) => form.setData('document_type', event.target.value)}
                                    >
                                        {documentTypes.map((type) => (
                                            <option key={type.value} value={type.value}>
                                                {type.label}
                                            </option>
                                        ))}
                                    </Select>
                                    <FieldError message={form.errors.document_type} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="document_number">Número de documento *</Label>
                                    <Input
                                        id="document_number"
                                        value={form.data.document_number}
                                        onChange={(event) => form.setData('document_number', event.target.value)}
                                        placeholder="71234567"
                                    />
                                    <FieldError message={form.errors.document_number} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="phone">Teléfono</Label>
                                    <Input
                                        id="phone"
                                        value={form.data.phone}
                                        onChange={(event) => form.setData('phone', event.target.value)}
                                        placeholder="999 000 000"
                                    />
                                    <FieldError message={form.errors.phone} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="email">Correo</Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        value={form.data.email}
                                        onChange={(event) => form.setData('email', event.target.value)}
                                        placeholder="cliente@correo.com"
                                    />
                                    <FieldError message={form.errors.email} />
                                </div>
                            </div>
                        )}

                        {step === 2 && (
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label htmlFor="membership_plan_id">Plan de membresía (opcional)</Label>
                                    <Select
                                        id="membership_plan_id"
                                        value={form.data.membership_plan_id}
                                        onChange={(event) => handlePlanChange(event.target.value)}
                                    >
                                        <option value="">Sin membresía inicial</option>
                                        {(plans ?? []).map((plan) => (
                                            <option key={plan.id} value={plan.id}>
                                                {plan.name}
                                                {(plan.included_members ?? 1) > 1
                                                    ? ` (Promo ${plan.included_members}x1)`
                                                    : ''}{' '}
                                                - {formatCurrency(plan.price_cents)} / {plan.duration_days} días
                                            </option>
                                        ))}
                                    </Select>
                                    <FieldError message={form.errors.membership_plan_id} />
                                </div>

                                {maxCompanions > 0 && (
                                    <div className="space-y-2.5 rounded-xl border border-primary/30 bg-primary/5 p-3 sm:col-span-2">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <p className="text-xs font-semibold">
                                                    Promoción {selectedPlan.included_members}x1 · Acompañante incluido
                                                </p>
                                                <p className="text-[11px] text-muted-foreground">
                                                    Un solo pago de {formatCurrency(selectedPlan.price_cents)} cubre a
                                                    ambos clientes.
                                                </p>
                                            </div>
                                            <Badge variant="outline" className="border-primary/40 text-primary">
                                                Pago único
                                            </Badge>
                                        </div>

                                        {companionSlots.map((slot, slotIndex) => (
                                            <div key={slotIndex} className="space-y-2 rounded-lg border bg-background p-2.5">
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <span className="text-[11px] font-medium text-muted-foreground">
                                                        Acompañante {slotIndex + 1} (opcional)
                                                    </span>
                                                    <div className="inline-flex rounded-md border bg-muted/40 p-0.5 text-[11px]">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                updateCompanionSlot(slotIndex, { mode: 'new' })
                                                            }
                                                            className={cn(
                                                                'rounded px-2 py-0.5 font-medium transition-colors',
                                                                slot.mode === 'new'
                                                                    ? 'bg-background text-foreground shadow-xs'
                                                                    : 'text-muted-foreground hover:text-foreground',
                                                            )}
                                                        >
                                                            Registrar nuevo
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                updateCompanionSlot(slotIndex, { mode: 'existing' })
                                                            }
                                                            className={cn(
                                                                'rounded px-2 py-0.5 font-medium transition-colors',
                                                                slot.mode === 'existing'
                                                                    ? 'bg-background text-foreground shadow-xs'
                                                                    : 'text-muted-foreground hover:text-foreground',
                                                            )}
                                                        >
                                                            Cliente existente
                                                        </button>
                                                    </div>
                                                </div>

                                                {slot.mode === 'new' ? (
                                                    <div className="grid gap-2 sm:grid-cols-2">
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
                                                ) : (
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
                                                )}
                                            </div>
                                        ))}

                                        <FieldError
                                            message={
                                                form.errors.companion_member_ids ||
                                                form.errors['companion_member_ids.0'] ||
                                                form.errors['new_companions.0.first_name'] ||
                                                form.errors['new_companions.0.last_name'] ||
                                                form.errors['new_companions.0.document_number']
                                            }
                                        />
                                    </div>
                                )}

                                {selectedPlan && (
                                    <div className="space-y-1.5 sm:col-span-2">
                                        <Label htmlFor="starts_on">Inicio de membresía</Label>
                                        <Input
                                            id="starts_on"
                                            type="date"
                                            value={form.data.starts_on}
                                            onChange={(event) => form.setData('starts_on', event.target.value)}
                                        />
                                        <FieldError message={form.errors.starts_on} />
                                        <p className="text-xs text-muted-foreground">
                                            Tarifa {formatCurrency(selectedPlan.price_cents)} · Vence aprox.{' '}
                                            {formatDate(addDays(form.data.starts_on, selectedPlan.duration_days))}
                                        </p>
                                    </div>
                                )}

                                <div className="space-y-1.5">
                                    <Label htmlFor="status">Estado</Label>
                                    <Select
                                        id="status"
                                        value={form.data.status}
                                        onChange={(event) => form.setData('status', event.target.value)}
                                    >
                                        {statuses.map((option) => (
                                            <option key={option.value} value={option.value}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </Select>
                                    <FieldError message={form.errors.status} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="joined_at">Fecha de registro</Label>
                                    <Input
                                        id="joined_at"
                                        type="date"
                                        value={form.data.joined_at}
                                        onChange={(event) => form.setData('joined_at', event.target.value)}
                                    />
                                    <FieldError message={form.errors.joined_at} />
                                </div>
                            </div>
                        )}

                        {step === 3 && (
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="birthdate">Fecha de nacimiento</Label>
                                    <Input
                                        id="birthdate"
                                        type="date"
                                        value={form.data.birthdate}
                                        onChange={(event) => form.setData('birthdate', event.target.value)}
                                    />
                                    <FieldError message={form.errors.birthdate} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="gender">Genero</Label>
                                    <Select
                                        id="gender"
                                        value={form.data.gender}
                                        onChange={(event) => form.setData('gender', event.target.value)}
                                    >
                                        {genderOptions.map((option) => (
                                            <option key={option.value} value={option.value}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </Select>
                                    <FieldError message={form.errors.gender} />
                                </div>

                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label htmlFor="address">Dirección</Label>
                                    <Input
                                        id="address"
                                        value={form.data.address}
                                        onChange={(event) => form.setData('address', event.target.value)}
                                        placeholder="Av., calle, distrito"
                                    />
                                    <FieldError message={form.errors.address} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="emergency_contact_name">Contacto de emergencia</Label>
                                    <Input
                                        id="emergency_contact_name"
                                        value={form.data.emergency_contact_name}
                                        onChange={(event) => form.setData('emergency_contact_name', event.target.value)}
                                        placeholder="Nombre y parentesco"
                                    />
                                    <FieldError message={form.errors.emergency_contact_name} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="emergency_contact_phone">Teléfono de emergencia</Label>
                                    <Input
                                        id="emergency_contact_phone"
                                        value={form.data.emergency_contact_phone}
                                        onChange={(event) =>
                                            form.setData('emergency_contact_phone', event.target.value)
                                        }
                                        placeholder="999 000 000"
                                    />
                                    <FieldError message={form.errors.emergency_contact_phone} />
                                </div>

                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label htmlFor="notes">Notas internas</Label>
                                    <Textarea
                                        id="notes"
                                        rows={2}
                                        value={form.data.notes}
                                        onChange={(event) => form.setData('notes', event.target.value)}
                                        placeholder="Lesiones, preferencias o avisos relevantes"
                                    />
                                    <FieldError message={form.errors.notes} />
                                </div>
                            </div>
                        )}

                        <DialogFooter className="flex-row items-center justify-between gap-2 sm:justify-between">
                            <div>
                                {step > 1 ? (
                                    <Button type="button" variant="outline" onClick={() => setStep(step - 1)}>
                                        <ArrowLeft className="size-4" />
                                        Anterior
                                    </Button>
                                ) : (
                                    <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                                        Cancelar
                                    </Button>
                                )}
                            </div>

                            <div className="flex items-center gap-2">
                                {step === 1 && (
                                    <Button type="button" onClick={() => goToStep(2)}>
                                        Siguiente
                                        <ArrowRight className="size-4" />
                                    </Button>
                                )}

                                {step === 2 && (
                                    <>
                                        <Button type="button" variant="outline" onClick={() => goToStep(3)}>
                                            Más datos
                                            <ArrowRight className="size-4" />
                                        </Button>
                                        <Button type="submit" disabled={form.processing}>
                                            <UserPlus className="size-4" />
                                            Registrar cliente
                                        </Button>
                                    </>
                                )}

                                {step === 3 && (
                                    <Button type="submit" disabled={form.processing}>
                                        <UserPlus className="size-4" />
                                        Registrar cliente
                                    </Button>
                                )}
                            </div>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </TenantLayout>
    );
}
