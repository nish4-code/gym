import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ArrowRight, Building2, Dumbbell, ShieldAlert } from 'lucide-react';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function TenantLogin({ tenant }) {
    const { centralDomain } = usePage().props;
    const form = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const port = window.location.port ? `:${window.location.port}` : '';
    const centralUrl = `${window.location.protocol}//${centralDomain}${port}/central/login`;
    const active = tenant?.status === 'active';

    const submit = (event) => {
        event.preventDefault();
        form.post('/login', {
            onFinish: () => form.reset('password'),
        });
    };

    return (
        <>
            <Head title={`Acceso ${tenant?.name ?? ''}`} />
            <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
                <div className="surface-grid pointer-events-none absolute inset-0 opacity-40" />
                <div className="pointer-events-none absolute -left-24 top-10 size-80 rounded-full bg-primary/10 blur-3xl" />

                <div className="relative w-full max-w-md">
                    <div className="mb-6 flex flex-col items-center text-center">
                        <div className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                            <Dumbbell className="size-6" />
                        </div>
                        <h1 className="mt-4 text-2xl font-semibold tracking-tight">{tenant?.name ?? 'Pulso'}</h1>
                        <p className="mt-1 text-sm text-muted-foreground">Panel del gimnasio</p>
                        <div className="mt-3">
                            <StatusBadge status={tenant?.status} />
                        </div>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>Iniciar sesion</CardTitle>
                            <CardDescription>Accede con tu cuenta de administrador o personal del gimnasio.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {!active && (
                                <div className="mb-4 flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
                                    <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                                    <span>Este sistema no esta activo. Contacta al administrador de la plataforma.</span>
                                </div>
                            )}

                            <form onSubmit={submit} className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="email">Correo</Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        autoComplete="email"
                                        value={form.data.email}
                                        onChange={(event) => form.setData('email', event.target.value)}
                                        placeholder="admin@gimnasio.test"
                                    />
                                    {form.errors.email && <p className="text-xs text-destructive">{form.errors.email}</p>}
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="password">Contrasena</Label>
                                    <Input
                                        id="password"
                                        type="password"
                                        autoComplete="current-password"
                                        value={form.data.password}
                                        onChange={(event) => form.setData('password', event.target.value)}
                                        placeholder="Tu contrasena"
                                    />
                                    {form.errors.password && (
                                        <p className="text-xs text-destructive">{form.errors.password}</p>
                                    )}
                                </div>

                                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <input
                                        type="checkbox"
                                        checked={form.data.remember}
                                        onChange={(event) => form.setData('remember', event.target.checked)}
                                        className="size-4 rounded border-input accent-primary"
                                    />
                                    Recordar sesion
                                </label>

                                <Button type="submit" className="w-full" disabled={form.processing || !active}>
                                    Entrar al gimnasio
                                    <ArrowRight className="size-4" />
                                </Button>
                            </form>

                            {tenant?.slug === 'demo' && (
                                <div className="mt-5 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                                    <p className="font-medium text-foreground">Credenciales demo</p>
                                    <p className="mt-1">admin@demo.test / password</p>
                                </div>
                            )}

                            <div className="mt-4 border-t pt-4">
                                <Link href={centralUrl} className="flex items-center gap-1.5 text-xs text-primary hover:underline">
                                    <Building2 className="size-3.5" />
                                    Acceso al panel central
                                </Link>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </>
    );
}
