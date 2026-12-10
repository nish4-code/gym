import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { ArrowLeft, Building2, Check, CreditCard, UserRound } from 'lucide-react';
import { CentralLayout } from '@/layouts/central-layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function slugify(value) {
    return value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export default function TenantCreate({ plans, modules }) {
    const [slugTouched, setSlugTouched] = useState(false);
    const form = useForm({
        name: '',
        slug: '',
        domain: '',
        status: 'active',
        plan_id: plans[0]?.id ?? '',
        admin_name: '',
        admin_email: '',
        admin_password: '',
        admin_password_confirmation: '',
        modules: plans[0]?.modules ?? [],
    });

    const changeName = (value) => {
        form.setData('name', value);

        if (!slugTouched) {
            form.setData('slug', slugify(value));
        }
    };

    const changePlan = (planId) => {
        const plan = plans.find((item) => item.id === planId);
        form.setData('plan_id', planId);

        if (plan) {
            form.setData('modules', plan.modules);
        }
    };

    const toggleModule = (module) => {
        const current = form.data.modules ?? [];
        const next = current.includes(module) ? current.filter((item) => item !== module) : [...current, module];
        form.setData('modules', next);
    };

    const submit = (event) => {
        event.preventDefault();
        form.post('/central/tenants');
    };

    return (
        <CentralLayout>
            <Head title="Nuevo cliente" />

            <section>
                <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2">
                    <Link href="/central/tenants">
                        <ArrowLeft className="size-4" />
                        Volver a clientes
                    </Link>
                </Button>
                <Badge variant="secondary" className="mb-3">Alta de tenant</Badge>
                <h1 className="text-3xl font-semibold tracking-tight">Nuevo cliente</h1>
                <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                    Crea el sistema de un gimnasio, su administrador inicial y los modulos habilitados.
                </p>
            </section>

            <form onSubmit={submit} className="mt-6 grid gap-4 xl:grid-cols-3">
                <div className="space-y-4 xl:col-span-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Building2 className="size-4 text-primary" />
                                Datos del gimnasio
                            </CardTitle>
                            <CardDescription>Nombre comercial, identificador y dominio.</CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2 sm:col-span-2">
                                <Label htmlFor="name">Nombre</Label>
                                <Input
                                    id="name"
                                    value={form.data.name}
                                    onChange={(event) => changeName(event.target.value)}
                                    placeholder="Gimnasio Central"
                                />
                                {form.errors.name && <p className="text-xs text-destructive">{form.errors.name}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="slug">Slug</Label>
                                <Input
                                    id="slug"
                                    value={form.data.slug}
                                    onChange={(event) => {
                                        setSlugTouched(true);
                                        form.setData('slug', slugify(event.target.value));
                                    }}
                                    placeholder="gimnasio-central"
                                />
                                {form.errors.slug && <p className="text-xs text-destructive">{form.errors.slug}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="domain">Dominio</Label>
                                <Input
                                    id="domain"
                                    value={form.data.domain}
                                    onChange={(event) => form.setData('domain', event.target.value)}
                                    placeholder="gimnasio-central.localhost"
                                />
                                {form.errors.domain && <p className="text-xs text-destructive">{form.errors.domain}</p>}
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <UserRound className="size-4 text-primary" />
                                Administrador inicial
                            </CardTitle>
                            <CardDescription>Esta cuenta podrá entrar al panel del gimnasio.</CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="admin_name">Nombre</Label>
                                <Input
                                    id="admin_name"
                                    value={form.data.admin_name}
                                    onChange={(event) => form.setData('admin_name', event.target.value)}
                                    placeholder="Ana Torres"
                                />
                                {form.errors.admin_name && (
                                    <p className="text-xs text-destructive">{form.errors.admin_name}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="admin_email">Correo</Label>
                                <Input
                                    id="admin_email"
                                    type="email"
                                    value={form.data.admin_email}
                                    onChange={(event) => form.setData('admin_email', event.target.value)}
                                    placeholder="ana@gimnasio.test"
                                />
                                {form.errors.admin_email && (
                                    <p className="text-xs text-destructive">{form.errors.admin_email}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="admin_password">Contraseña</Label>
                                <Input
                                    id="admin_password"
                                    type="password"
                                    value={form.data.admin_password}
                                    onChange={(event) => form.setData('admin_password', event.target.value)}
                                    placeholder="Mínimo 8 caracteres"
                                />
                                {form.errors.admin_password && (
                                    <p className="text-xs text-destructive">{form.errors.admin_password}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="admin_password_confirmation">Confirmar contraseña</Label>
                                <Input
                                    id="admin_password_confirmation"
                                    type="password"
                                    value={form.data.admin_password_confirmation}
                                    onChange={(event) =>
                                        form.setData('admin_password_confirmation', event.target.value)
                                    }
                                    placeholder="Repite la contraseña"
                                />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <CreditCard className="size-4 text-primary" />
                                Plan
                            </CardTitle>
                            <CardDescription>Define limites y modulos por defecto.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {plans.map((plan) => (
                                <label
                                    key={plan.id}
                                    className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-accent/40"
                                >
                                    <input
                                        type="radio"
                                        name="plan_id"
                                        checked={form.data.plan_id === plan.id}
                                        onChange={() => changePlan(plan.id)}
                                        className="mt-1 size-4 accent-primary"
                                    />
                                    <span className="flex-1">
                                        <span className="flex items-center justify-between gap-2 text-sm font-medium">
                                            {plan.name}
                                            <span>${(plan.price_cents / 100).toFixed(0)}</span>
                                        </span>
                                        <span className="mt-1 block text-xs text-muted-foreground">
                                            {plan.max_users} usuarios · {plan.max_members} socios
                                        </span>
                                    </span>
                                </label>
                            ))}
                            {form.errors.plan_id && <p className="text-xs text-destructive">{form.errors.plan_id}</p>}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Modulos</CardTitle>
                            <CardDescription>Habilita solo lo que el cliente necesita.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2">
                            {Object.entries(modules).map(([key, label]) => {
                                const checked = (form.data.modules ?? []).includes(key);

                                return (
                                    <label
                                        key={key}
                                        className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition-colors hover:bg-accent/40"
                                    >
                                        <span
                                            className={`flex size-4 items-center justify-center rounded border ${
                                                checked ? 'border-primary bg-primary text-primary-foreground' : 'border-input'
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
                            {form.errors.modules && <p className="text-xs text-destructive">{form.errors.modules}</p>}
                        </CardContent>
                    </Card>

                    <Button type="submit" className="w-full" disabled={form.processing}>
                        Crear cliente
                    </Button>
                </div>
            </form>
        </CentralLayout>
    );
}
