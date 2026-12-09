import { Head, Link, router, useForm } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import {
    CalendarClock,
    CheckCircle2,
    CreditCard,
    Layers,
    Pencil,
    Plus,
    Sparkles,
    Trash2,
    Users,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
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
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';
import { PlanFields } from './plan-fields';

export default function MembershipPlansIndex({ plans, can_create }) {
    const [confirmId, setConfirmId] = useState(null);
    const [createOpen, setCreateOpen] = useState(false);
    const [editingPlan, setEditingPlan] = useState(null);
    const [filter, setFilter] = useState('all');

    const form = useForm({
        name: '',
        description: '',
        price: '',
        duration_days: '30',
        included_members: '1',
        is_active: true,
    });

    const editForm = useForm({
        name: '',
        description: '',
        price: '',
        duration_days: '30',
        included_members: '1',
        is_active: true,
    });

    const active = plans.filter((plan) => plan.is_active);
    const inactive = plans.filter((plan) => !plan.is_active);
    const memberships = plans.reduce((total, plan) => total + plan.memberships_count, 0);
    const averagePrice = plans.length
        ? Math.round(plans.reduce((total, plan) => total + plan.price_cents, 0) / plans.length)
        : 0;

    const mostPopularId = useMemo(() => {
        const ranked = [...active].sort((a, b) => b.memberships_count - a.memberships_count);
        return ranked[0] && ranked[0].memberships_count > 0 ? ranked[0].id : null;
    }, [active]);

    const visiblePlans = useMemo(() => {
        if (filter === 'active') {
            return active;
        }

        if (filter === 'inactive') {
            return inactive;
        }

        return plans;
    }, [plans, active, inactive, filter]);

    const openCreate = () => {
        form.reset();
        form.clearErrors();
        setCreateOpen(true);
    };

    const openEdit = (plan) => {
        editForm.setData({
            name: plan.name ?? '',
            description: plan.description ?? '',
            price: ((plan.price_cents ?? 0) / 100).toFixed(2),
            duration_days: String(plan.duration_days ?? 30),
            included_members: String(plan.included_members ?? 1),
            is_active: Boolean(plan.is_active),
        });
        editForm.clearErrors();
        setEditingPlan(plan);
    };

    const submit = (event) => {
        event.preventDefault();
        form.transform((data) => ({
            name: data.name,
            description: data.description,
            price_cents: Math.round(Number(data.price || 0) * 100),
            duration_days: Number(data.duration_days || 0),
            included_members: Number(data.included_members || 1),
            is_active: data.is_active,
        }));
        form.post('/app/membership-plans', {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                setCreateOpen(false);
            },
        });
    };

    const submitEdit = (event) => {
        event.preventDefault();

        if (!editingPlan) {
            return;
        }

        editForm.transform((data) => ({
            name: data.name,
            description: data.description,
            price_cents: Math.round(Number(data.price || 0) * 100),
            duration_days: Number(data.duration_days || 0),
            included_members: Number(data.included_members || 1),
            is_active: data.is_active,
        }));
        editForm.patch(`/app/membership-plans/${editingPlan.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setEditingPlan(null);
            },
        });
    };

    const remove = (id) => {
        router.delete(`/app/membership-plans/${id}`, {
            preserveScroll: true,
            onFinish: () => setConfirmId(null),
        });
    };

    return (
        <TenantLayout>
            <Head title="Planes y precios" />

            <PageHeader
                icon={CreditCard}
                eyebrow="Membresias y tarifas"
                title="Planes y precios"
                description="Controla los planes y tarifas que ofrece tu gimnasio. El precio y la duracion se aplican al asignar o renovar una membresia."
                actions={
                    <>
                        <Button variant="outline" asChild>
                            <Link href="/app/members">
                                <Users className="size-4" />
                                Clientes
                            </Link>
                        </Button>
                        {can_create && (
                            <Button onClick={openCreate}>
                                <Plus className="size-4" />
                                Nuevo plan
                            </Button>
                        )}
                    </>
                }
            />

            <MetricStrip
                className="mt-6"
                items={[
                    { icon: Layers, label: 'Planes', value: plans.length, detail: 'Configurados en el gimnasio' },
                    {
                        icon: CalendarClock,
                        label: 'Activos',
                        value: active.length,
                        detail: 'Disponibles para asignar',
                        tone: 'success',
                    },
                    {
                        icon: Users,
                        label: 'Membresias',
                        value: memberships,
                        detail: 'Vinculadas a algun plan',
                    },
                    {
                        icon: CreditCard,
                        label: 'Precio medio',
                        value: formatCurrency(averagePrice),
                        detail: 'Entre los planes actuales',
                    },
                ]}
            />

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-lg border bg-card p-1 text-xs">
                    {[
                        { value: 'all', label: `Todos (${plans.length})` },
                        { value: 'active', label: `Activos (${active.length})` },
                        { value: 'inactive', label: `Inactivos (${inactive.length})` },
                    ].map((tab) => (
                        <button
                            key={tab.value}
                            type="button"
                            onClick={() => setFilter(tab.value)}
                            className={cn(
                                'rounded-md px-3 py-1.5 font-medium transition-colors',
                                filter === tab.value
                                    ? 'bg-primary text-primary-foreground'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
                <p className="text-xs text-muted-foreground">
                    Los planes inactivos no aparecen al registrar o renovar clientes.
                </p>
            </div>

            {visiblePlans.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed bg-card p-12 text-center">
                    <p className="text-sm font-medium">No hay planes en esta categoria.</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Crea un nuevo plan para definir tarifas y duraciones en soles.
                    </p>
                    {can_create && (
                        <Button className="mt-4" onClick={openCreate}>
                            <Plus className="size-4" />
                            Crear primer plan
                        </Button>
                    )}
                </div>
            ) : (
                <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {visiblePlans.map((plan) => {
                        const isPopular = plan.id === mostPopularId;
                        const dailyCents =
                            plan.duration_days > 0 ? Math.round(plan.price_cents / plan.duration_days) : 0;

                        return (
                            <div
                                key={plan.id}
                                className={cn(
                                    'flex flex-col justify-between rounded-2xl border bg-card p-5 transition-all hover:shadow-md',
                                    isPopular && 'border-primary/60 ring-1 ring-primary/20',
                                    !plan.is_active && 'opacity-70',
                                )}
                            >
                                <div>
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-center gap-2.5">
                                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                                <Layers className="size-5" />
                                            </div>
                                            <div>
                                                <h3 className="text-base font-semibold tracking-tight">{plan.name}</h3>
                                                <p className="text-xs text-muted-foreground">
                                                    {plan.duration_days} dias de vigencia
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                                            {(plan.included_members ?? 1) > 1 && (
                                                <Badge variant="outline" className="border-primary/40 text-primary">
                                                    Promo {plan.included_members}x1
                                                </Badge>
                                            )}
                                            {isPopular && (
                                                <Badge variant="default" className="gap-1">
                                                    <Sparkles className="size-3" />
                                                    Mas elegido
                                                </Badge>
                                            )}
                                            <Badge variant={plan.is_active ? 'success' : 'outline'}>
                                                {plan.is_active ? 'Activo' : 'Inactivo'}
                                            </Badge>
                                        </div>
                                    </div>

                                    <div className="mt-5 flex items-baseline gap-1.5 border-b pb-4">
                                        <span className="text-3xl font-bold tracking-tight">
                                            {formatCurrency(plan.price_cents)}
                                        </span>
                                        <span className="text-sm text-muted-foreground">/ {plan.duration_days}d</span>
                                        {dailyCents > 0 && (
                                            <span className="ml-auto text-xs text-muted-foreground">
                                                {formatCurrency(dailyCents)} / dia
                                            </span>
                                        )}
                                    </div>

                                    <p className="mt-4 min-h-10 text-sm text-muted-foreground">
                                        {plan.description || 'Acceso general a las instalaciones durante el periodo.'}
                                    </p>

                                    <div className="mt-4 space-y-2 text-xs text-muted-foreground">
                                        <div className="flex items-center gap-2">
                                            <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                                            <span>Duracion exacta de {plan.duration_days} dias calendario</span>
                                        </div>
                                        {(plan.included_members ?? 1) > 1 && (
                                            <div className="flex items-center gap-2 font-medium text-foreground">
                                                <Users className="size-3.5 text-primary" />
                                                <span>
                                                    Incluye hasta {plan.included_members} personas en un solo pago
                                                </span>
                                            </div>
                                        )}
                                        <div className="flex items-center gap-2">
                                            <Users className="size-3.5 text-primary" />
                                            <span>
                                                {plan.memberships_count}{' '}
                                                {plan.memberships_count === 1
                                                    ? 'membresia emitida'
                                                    : 'membresias emitidas'}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-5 flex items-center justify-between gap-2 border-t pt-4">
                                    {confirmId === plan.id ? (
                                        <div className="flex w-full items-center justify-end gap-2">
                                            <Button variant="ghost" size="sm" onClick={() => setConfirmId(null)}>
                                                Cancelar
                                            </Button>
                                            <Button variant="destructive" size="sm" onClick={() => remove(plan.id)}>
                                                Confirmar baja
                                            </Button>
                                        </div>
                                    ) : (
                                        <>
                                            {plan.can_update ? (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="flex-1"
                                                    onClick={() => openEdit(plan)}
                                                >
                                                    <Pencil className="size-3.5" />
                                                    Editar precio y plan
                                                </Button>
                                            ) : (
                                                <span />
                                            )}
                                            {plan.can_delete && (
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    aria-label={`Eliminar ${plan.name}`}
                                                    onClick={() => setConfirmId(plan.id)}
                                                >
                                                    <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
                                                </Button>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent className="sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle>Nuevo plan de membresia</DialogTitle>
                        <DialogDescription>
                            Define el precio en soles y los dias que se suman al asignar esta membresia.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submit} className="space-y-4">
                        <PlanFields form={form} bare />
                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                Crear plan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={Boolean(editingPlan)} onOpenChange={(open) => !open && setEditingPlan(null)}>
                <DialogContent className="sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle>Editar plan y precio</DialogTitle>
                        <DialogDescription>
                            Ajusta el precio, la duracion o el estado del plan. Las membresias ya emitidas conservan su
                            tarifa original.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitEdit} className="space-y-4">
                        <PlanFields form={editForm} bare />
                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setEditingPlan(null)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={editForm.processing}>
                                Guardar cambios
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </TenantLayout>
    );
}
