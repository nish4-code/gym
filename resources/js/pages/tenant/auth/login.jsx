import { useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import {
    ArrowRight,
    CalendarCheck,
    CreditCard,
    Dumbbell,
    Eye,
    EyeOff,
    KeyRound,
    Lock,
    Mail,
    ShieldAlert,
} from 'lucide-react';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const highlights = [
    {
        icon: KeyRound,
        title: 'Control de asistencia al instante',
        description: 'Registra entradas y salidas por DNI, nombre o código QR.',
    },
    {
        icon: CreditCard,
        title: 'Membresías, cobros y punto de venta',
        description: 'Controla renovaciones, caja diaria y ventas en recepción.',
    },
    {
        icon: CalendarCheck,
        title: 'Clases y operación organizada',
        description: 'Agenda sesiones, reservas, inventario y avisos en un solo lugar.',
    },
];

export default function TenantLogin({ tenant }) {
    const [showPassword, setShowPassword] = useState(false);
    const form = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const active = tenant?.status === 'active';

    const submit = (event) => {
        event.preventDefault();
        form.post('/login', {
            onFinish: () => form.reset('password'),
        });
    };

    return (
        <>
            <Head title={`Acceso · ${tenant?.name ?? 'Gimnasio'}`} />
            <div className="grid min-h-screen bg-background lg:grid-cols-2">
                <div className="relative hidden overflow-hidden border-r bg-card p-10 lg:flex lg:flex-col lg:justify-between xl:p-14">
                    <div className="surface-grid pointer-events-none absolute inset-0 opacity-45" />
                    <div className="pointer-events-none absolute -left-24 -top-24 size-96 rounded-full bg-primary/15 blur-3xl" />
                    <div className="pointer-events-none absolute -bottom-24 right-0 size-80 rounded-full bg-primary/10 blur-3xl" />

                    <div className="relative flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                                <Dumbbell className="size-5" />
                            </div>
                            <div className="min-w-0">
                                <p className="truncate text-lg font-semibold tracking-tight">{tenant?.name ?? 'Pulso'}</p>
                                <p className="text-xs text-muted-foreground">Sistema de gestión de gimnasio</p>
                            </div>
                        </div>
                        <StatusBadge status={tenant?.status} />
                    </div>

                    <div className="relative max-w-md">
                        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                            Panel operativo
                        </p>
                        <h1 className="mt-3 text-4xl font-semibold tracking-tight">
                            Todo tu gimnasio bajo control desde recepción.
                        </h1>
                        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                            Administra clientes, membresías, asistencias y ventas con rapidez desde cualquier dispositivo.
                        </p>

                        <div className="mt-8 space-y-4">
                            {highlights.map(({ icon: Icon, title, description }) => (
                                <div
                                    key={title}
                                    className="flex items-start gap-3.5 rounded-xl border bg-background/70 p-3.5 backdrop-blur-xs"
                                >
                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                        <Icon className="size-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold">{title}</p>
                                        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <p className="relative text-xs text-muted-foreground">
                        {tenant?.name ?? 'Pulso'} · Acceso seguro para el equipo
                    </p>
                </div>

                <div className="relative flex items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
                    <div className="pointer-events-none absolute -right-20 top-10 size-72 rounded-full bg-primary/10 blur-3xl lg:hidden" />

                    <div className="relative w-full max-w-md">
                        <div className="mb-6 flex flex-col items-center text-center lg:hidden">
                            <div className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                                <Dumbbell className="size-6" />
                            </div>
                            <h1 className="mt-3.5 text-2xl font-semibold tracking-tight">{tenant?.name ?? 'Pulso'}</h1>
                            <p className="mt-1 text-sm text-muted-foreground">Panel del gimnasio</p>
                            <div className="mt-2.5">
                                <StatusBadge status={tenant?.status} />
                            </div>
                        </div>

                        <Card className="shadow-sm">
                            <CardHeader className="space-y-1.5">
                                <CardTitle className="text-2xl tracking-tight">Iniciar sesión</CardTitle>
                                <CardDescription>
                                    Ingresa tus credenciales para acceder a {tenant?.name ?? 'tu gimnasio'}.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {!active && (
                                    <div className="mb-4 flex gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
                                        <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                                        <span>Este sistema no está activo. Contacta al administrador de la plataforma.</span>
                                    </div>
                                )}

                                <form onSubmit={submit} className="space-y-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="email">Correo electrónico</Label>
                                        <div className="relative">
                                            <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                                            <Input
                                                id="email"
                                                type="email"
                                                autoComplete="email"
                                                value={form.data.email}
                                                onChange={(event) => form.setData('email', event.target.value)}
                                                placeholder="correo@gimnasio.com"
                                                className="pl-9"
                                            />
                                        </div>
                                        {form.errors.email && <p className="text-xs text-destructive">{form.errors.email}</p>}
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="password">Contraseña</Label>
                                        <div className="relative">
                                            <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                                            <Input
                                                id="password"
                                                type={showPassword ? 'text' : 'password'}
                                                autoComplete="current-password"
                                                value={form.data.password}
                                                onChange={(event) => form.setData('password', event.target.value)}
                                                placeholder="Ingresa tu contraseña"
                                                className="pl-9 pr-10"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword((current) => !current)}
                                                aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
                                            >
                                                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                            </button>
                                        </div>
                                        {form.errors.password && (
                                            <p className="text-xs text-destructive">{form.errors.password}</p>
                                        )}
                                    </div>

                                    <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                                        <input
                                            type="checkbox"
                                            checked={form.data.remember}
                                            onChange={(event) => form.setData('remember', event.target.checked)}
                                            className="size-4 rounded border-input accent-primary"
                                        />
                                        Mantener sesión iniciada
                                    </label>

                                    <Button type="submit" className="h-10 w-full" disabled={form.processing || !active}>
                                        Entrar al gimnasio
                                        <ArrowRight className="size-4" />
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </>
    );
}
