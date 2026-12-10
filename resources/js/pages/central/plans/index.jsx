import { useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { Check, CreditCard, Pencil, Plus, Users } from 'lucide-react';
import { CentralLayout } from '@/layouts/central-layout';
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
import { formatCurrency } from '@/lib/format';

function slugify(value) {
    return value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export default function PlansIndex({ plans, modules }) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingPlan, setEditingPlan] = useState(null);
    const [slugTouched, setSlugTouched] = useState(false);

    const form = useForm({
        name: '',
        slug: '',
        price: '99.00',
        max_users: '10',
        max_members: '500',
        modules: Object.keys(modules),
    });

    const openCreate = () => {
        setEditingPlan(null);
        setSlugTouched(false);
        form.setData({
            name: '',
            slug: '',
            price: '99.00',
            max_users: '10',
            max_members: '500',
            modules: Object.keys(modules),
        });
        form.clearErrors();
        setDialogOpen(true);
    };

    const openEdit = (plan) => {
        setEditingPlan(plan);
        setSlugTouched(true);
        form.setData({
            name: plan.name,
            slug: plan.slug,
            price: ((plan.price_cents ?? 0) / 100).toFixed(2),
            max_users: String(plan.max_users ?? 1),
            max_members: String(plan.max_members ?? 50),
            modules: plan.modules ?? [],
        });
        form.clearErrors();
        setDialogOpen(true);
    };

    const toggleModule = (key) => {
        const current = form.data.modules ?? [];
        const next = current.includes(key) ? current.filter((item) => item !== key) : [...current, key];
        form.setData('modules', next);
    };

    const submit = (event) => {
        event.preventDefault();

        form.transform((data) => ({
            name: data.name,
            slug: data.slug,
            price_cents: Math.round(Number(data.price || 0) * 100),
            max_users: Number(data.max_users || 1),
            max_members: Number(data.max_members || 1),
            modules: data.modules,
        }));

        if (editingPlan) {
            form.patch(`/central/plans/${editingPlan.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    setDialogOpen(false);
                    setEditingPlan(null);
                },
            });
            return;
        }

        form.post('/central/plans', {
            preserveScroll: true,
            onSuccess: () => setDialogOpen(false),
        });
    };

    return (
        <CentralLayout>
            <Head title="Planes" />

            <PageHeader
                icon={CreditCard}
                eyebrow="Plataforma"
                title="Planes de suscripción"
                description="Configura precios, límites de usuarios y socios, y módulos incluidos en cada plan."
                actions={
                    <Button type="button" onClick={openCreate}>
                        <Plus className="size-4" />
                        Nuevo plan
                    </Button>
                }
            />

            <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {plans.map((plan) => (
                    <div key={plan.id} className="flex flex-col justify-between rounded-xl border bg-card p-5">
                        <div>
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <p className="text-base font-semibold">{plan.name}</p>
                                    <p className="font-mono text-xs text-muted-foreground">{plan.slug}</p>
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    onClick={() => openEdit(plan)}
                                    aria-label={`Editar ${plan.name}`}
                                    title="Editar plan"
                                >
                                    <Pencil className="size-4" />
                                </Button>
                            </div>

                            <p className="mt-4 text-2xl font-bold">
                                {formatCurrency(plan.price_cents)}
                                <span className="text-xs font-normal text-muted-foreground"> / mes</span>
                            </p>

                            <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border bg-muted/30 p-3 text-xs">
                                <div>
                                    <p className="text-muted-foreground">Máx. usuarios</p>
                                    <p className="mt-0.5 text-sm font-semibold">{plan.max_users}</p>
                                </div>
                                <div>
                                    <p className="text-muted-foreground">Máx. socios</p>
                                    <p className="mt-0.5 text-sm font-semibold">{plan.max_members}</p>
                                </div>
                            </div>

                            <div className="mt-4 flex flex-wrap gap-1.5">
                                {(plan.modules ?? []).map((key) => (
                                    <Badge key={key} variant="secondary">
                                        {modules[key] ?? key}
                                    </Badge>
                                ))}
                            </div>
                        </div>

                        <div className="mt-5 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <Users className="size-3.5" />
                                {plan.tenants_count} {plan.tenants_count === 1 ? 'cliente' : 'clientes'}
                            </span>
                            <span>{(plan.modules ?? []).length} módulos</span>
                        </div>
                    </div>
                ))}
            </div>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>{editingPlan ? `Editar plan ${editingPlan.name}` : 'Nuevo plan'}</DialogTitle>
                        <DialogDescription>
                            Define el precio mensual, los límites operativos y los módulos incluidos.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={submit} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="plan-name">Nombre *</Label>
                                <Input
                                    id="plan-name"
                                    value={form.data.name}
                                    onChange={(event) => {
                                        const value = event.target.value;
                                        form.setData('name', value);
                                        if (!slugTouched) {
                                            form.setData('slug', slugify(value));
                                        }
                                    }}
                                    placeholder="Pro"
                                />
                                {form.errors.name && <p className="text-xs text-destructive">{form.errors.name}</p>}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="plan-slug">Slug *</Label>
                                <Input
                                    id="plan-slug"
                                    value={form.data.slug}
                                    onChange={(event) => {
                                        setSlugTouched(true);
                                        form.setData('slug', slugify(event.target.value));
                                    }}
                                    placeholder="pro"
                                />
                                {form.errors.slug && <p className="text-xs text-destructive">{form.errors.slug}</p>}
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="plan-price">Precio (S/) *</Label>
                                <Input
                                    id="plan-price"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={form.data.price}
                                    onChange={(event) => form.setData('price', event.target.value)}
                                />
                                {form.errors.price_cents && (
                                    <p className="text-xs text-destructive">{form.errors.price_cents}</p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="plan-users">Máx. usuarios *</Label>
                                <Input
                                    id="plan-users"
                                    type="number"
                                    min="1"
                                    value={form.data.max_users}
                                    onChange={(event) => form.setData('max_users', event.target.value)}
                                />
                                {form.errors.max_users && (
                                    <p className="text-xs text-destructive">{form.errors.max_users}</p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="plan-members">Máx. socios *</Label>
                                <Input
                                    id="plan-members"
                                    type="number"
                                    min="1"
                                    value={form.data.max_members}
                                    onChange={(event) => form.setData('max_members', event.target.value)}
                                />
                                {form.errors.max_members && (
                                    <p className="text-xs text-destructive">{form.errors.max_members}</p>
                                )}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label>Módulos incluidos *</Label>
                            <div className="grid gap-2 sm:grid-cols-2">
                                {Object.entries(modules).map(([key, label]) => {
                                    const checked = (form.data.modules ?? []).includes(key);

                                    return (
                                        <label
                                            key={key}
                                            className="flex cursor-pointer items-center gap-2.5 rounded-lg border p-2.5 text-sm hover:bg-accent/40"
                                        >
                                            <span
                                                className={`flex size-4 items-center justify-center rounded border ${
                                                    checked
                                                        ? 'border-primary bg-primary text-primary-foreground'
                                                        : 'border-input'
                                                }`}
                                            >
                                                {checked && <Check className="size-3" />}
                                            </span>
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => toggleModule(key)}
                                                className="sr-only"
                                            />
                                            <span>{label}</span>
                                        </label>
                                    );
                                })}
                            </div>
                            {form.errors.modules && <p className="text-xs text-destructive">{form.errors.modules}</p>}
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setDialogOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {editingPlan ? 'Guardar cambios' : 'Crear plan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </CentralLayout>
    );
}
