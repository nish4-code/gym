import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { CalendarClock, CreditCard, Layers, Pencil, Plus, Trash2, Users } from 'lucide-react';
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
import { PlanFields } from './plan-fields';

export default function MembershipPlansIndex({ plans, can_create }) {
    const [confirmId, setConfirmId] = useState(null);
    const [createOpen, setCreateOpen] = useState(false);
    const [editingPlan, setEditingPlan] = useState(null);

    const form = useForm({
        name: '',
        description: '',
        price: '',
        duration_days: '30',
        is_active: true,
    });

    const editForm = useForm({
        name: '',
        description: '',
        price: '',
        duration_days: '30',
        is_active: true,
    });

    const active = plans.filter((plan) => plan.is_active);
    const memberships = plans.reduce((total, plan) => total + plan.memberships_count, 0);
    const averagePrice = plans.length
        ? Math.round(plans.reduce((total, plan) => total + plan.price_cents, 0) / plans.length)
        : 0;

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
                description="Controla los planes y precios que ofrece el gimnasio. El precio y la duracion se aplican automaticamente al asignar una membresia."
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
                        icon: CreditCard,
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

            <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div>
                        <p className="text-sm font-semibold">Catalogo de planes y tarifas</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Los planes inactivos no aparecen al registrar nuevos clientes.
                        </p>
                    </div>
                    <Badge variant="outline">{plans.length} planes</Badge>
                </div>

                {plans.length === 0 ? (
                    <div className="p-4">
                        <div className="rounded-lg border border-dashed p-10 text-center">
                            <p className="text-sm font-medium">Todavia no hay planes de membresia.</p>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Crea el primero para definir los precios y asignar membresias a los clientes.
                            </p>
                        </div>
                    </div>
                ) : (
                    <div className="divide-y">
                        {plans.map((plan) => (
                            <div
                                key={plan.id}
                                className={`flex flex-wrap items-center gap-4 px-4 py-4 transition-colors hover:bg-muted/20 ${
                                    plan.is_active ? '' : 'opacity-70'
                                }`}
                            >
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                    <Layers className="size-5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <p className="font-medium">{plan.name}</p>
                                        <Badge variant={plan.is_active ? 'success' : 'outline'}>
                                            {plan.is_active ? 'Activo' : 'Inactivo'}
                                        </Badge>
                                    </div>
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                        {plan.description || 'Sin descripcion'}
                                    </p>
                                </div>
                                <div className="grid grid-cols-3 gap-6 text-sm">
                                    <div>
                                        <p className="text-xs text-muted-foreground">Precio</p>
                                        <p className="font-semibold text-foreground">{formatCurrency(plan.price_cents)}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-muted-foreground">Duracion</p>
                                        <p className="font-medium">{plan.duration_days} dias</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-muted-foreground">Membresias</p>
                                        <p className="font-medium">{plan.memberships_count}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    {confirmId === plan.id ? (
                                        <>
                                            <Button variant="destructive" size="sm" onClick={() => remove(plan.id)}>
                                                Confirmar
                                            </Button>
                                            <Button variant="ghost" size="sm" onClick={() => setConfirmId(null)}>
                                                Cancelar
                                            </Button>
                                        </>
                                    ) : (
                                        <>
                                            {plan.can_update && (
                                                <Button variant="outline" size="sm" onClick={() => openEdit(plan)}>
                                                    <Pencil className="size-3.5" />
                                                    Editar precio
                                                </Button>
                                            )}
                                            {plan.can_delete && (
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    aria-label={`Eliminar ${plan.name}`}
                                                    onClick={() => setConfirmId(plan.id)}
                                                >
                                                    <Trash2 className="size-4" />
                                                </Button>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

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
