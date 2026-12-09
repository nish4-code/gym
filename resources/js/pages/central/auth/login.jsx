import { useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { ArrowRight, Dumbbell, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function CentralLogin() {
    const [showPassword, setShowPassword] = useState(false);
    const form = useForm({
        email: '',
        password: '',
        remember: false,
    });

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
                        <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                            <Dumbbell className="size-5" />
                        </div>
                        <div>
                            <p className="text-lg font-semibold tracking-tight">Pulso</p>
                            <p className="text-xs text-muted-foreground">Administración central</p>
                        </div>
                    </div>

                    <div className="relative max-w-md">
                        <p className="text-xs font-semibold uppercase tracking-wider text-primary">Superadministración</p>
                        <h1 className="mt-3 text-4xl font-semibold tracking-tight">
                            Un panel para crear y operar cada gimnasio.
                        </h1>
                        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                            Crea clientes, asigna planes, habilita módulos y controla el estado de cada gimnasio desde
                            un único contexto central.
                        </p>
                        <div className="mt-8 space-y-3">
                            {[
                                'Aislamiento de datos por cliente',
                                'Activación y suspensión inmediata',
                                'Auditoría de acciones sensibles',
                            ].map((item) => (
                                <div key={item} className="flex items-center gap-2.5 text-sm">
                                    <ShieldCheck className="size-4 shrink-0 text-primary" />
                                    <span>{item}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <p className="relative text-xs text-muted-foreground">
                        Pulso · Plataforma de gestión para gimnasios
                    </p>
                </div>

                <div className="flex items-center justify-center px-4 py-10 sm:px-6">
                    <div className="w-full max-w-md">
                        <div className="mb-6 flex items-center gap-3 lg:hidden">
                            <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                                <Dumbbell className="size-5" />
                            </div>
                            <div>
                                <p className="font-semibold tracking-tight">Pulso</p>
                                <p className="text-xs text-muted-foreground">Administración central</p>
                            </div>
                        </div>

                        <Card className="shadow-sm">
                            <CardHeader>
                                <CardTitle className="text-xl">Acceso central</CardTitle>
                                <CardDescription>
                                    Ingresa con tu cuenta de superadministrador para gestionar los clientes.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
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
                                                placeholder="correo@empresa.com"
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
                                        Recordar sesión
                                    </label>

                                    <Button type="submit" className="h-10 w-full" disabled={form.processing}>
                                        Entrar al panel central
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
