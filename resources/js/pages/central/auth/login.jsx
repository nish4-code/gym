import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ArrowRight, Building2, Dumbbell, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function CentralLogin() {
    const { tenantBaseDomain } = usePage().props;
    const form = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const port = window.location.port ? `:${window.location.port}` : '';
    const demoUrl = `${window.location.protocol}//demo-gym.${tenantBaseDomain}${port}/login`;

    const submit = (event) => {
        event.preventDefault();
        form.post('/central/login', {
            onFinish: () => form.reset('password'),
        });
    };

    return (
        <>
            <Head title="Acceso central" />
            <div className="grid min-h-screen lg:grid-cols-2">
                <div className="relative hidden overflow-hidden border-r bg-card p-10 lg:flex lg:flex-col lg:justify-between">
                    <div className="surface-grid pointer-events-none absolute inset-0 opacity-40" />
                    <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-primary/15 blur-3xl" />

                    <div className="relative flex items-center gap-3">
                        <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                            <Dumbbell className="size-5" />
                        </div>
                        <div>
                            <p className="text-lg font-semibold tracking-tight">Pulso</p>
                            <p className="text-xs text-muted-foreground">Central SaaS</p>
                        </div>
                    </div>

                    <div className="relative max-w-md">
                        <p className="text-xs font-semibold uppercase tracking-wider text-primary">Superadministracion</p>
                        <h1 className="mt-3 text-4xl font-semibold tracking-tight">
                            Un panel para crear y operar cada gimnasio.
                        </h1>
                        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                            Crea tenants, asigna planes, habilita modulos y controla el estado de cada cliente desde un
                            unico contexto central.
                        </p>
                        <div className="mt-8 space-y-3">
                            {[
                                'Aislamiento de datos por tenant',
                                'Activacion y suspension inmediata',
                                'Auditoria de acciones sensibles',
                            ].map((item) => (
                                <div key={item} className="flex items-center gap-2 text-sm">
                                    <ShieldCheck className="size-4 text-primary" />
                                    <span>{item}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <p className="relative text-xs text-muted-foreground">
                        Fase 8. SaaS y lanzamiento.
                    </p>
                </div>

                <div className="flex items-center justify-center px-4 py-10">
                    <div className="w-full max-w-md">
                        <div className="mb-6 flex items-center gap-3 lg:hidden">
                            <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                                <Dumbbell className="size-5" />
                            </div>
                            <div>
                                <p className="font-semibold tracking-tight">Pulso</p>
                                <p className="text-xs text-muted-foreground">Central SaaS</p>
                            </div>
                        </div>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-xl">Acceso central</CardTitle>
                                <CardDescription>
                                    Ingresa con la cuenta de superadministrador para gestionar los clientes.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={submit} className="space-y-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="email">Correo</Label>
                                        <Input
                                            id="email"
                                            type="email"
                                            autoComplete="email"
                                            value={form.data.email}
                                            onChange={(event) => form.setData('email', event.target.value)}
                                            placeholder="admin@pulso.test"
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

                                    <Button type="submit" className="w-full" disabled={form.processing}>
                                        Entrar al panel central
                                        <ArrowRight className="size-4" />
                                    </Button>
                                </form>

                                <div className="mt-5 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                                    <p className="font-medium text-foreground">Credenciales demo</p>
                                    <p className="mt-1">admin@pulso.test / password</p>
                                </div>

                                <div className="mt-4 flex items-center justify-between text-xs">
                                    <Link href={demoUrl} className="flex items-center gap-1.5 text-primary hover:underline">
                                        <Building2 className="size-3.5" />
                                        Ir al gimnasio demo
                                    </Link>
                                    <span className="text-muted-foreground">Tenant demo.localhost</span>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </>
    );
}
