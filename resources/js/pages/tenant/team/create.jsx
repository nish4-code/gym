import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, ShieldCheck, UserPlus } from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function TeamCreate({ roles, usage }) {
    const form = useForm({
        name: '',
        email: '',
        role: roles[0]?.value ?? '',
        password: '',
        password_confirmation: '',
    });

    const submit = (event) => {
        event.preventDefault();
        form.post('/app/team', {
            onFinish: () => form.reset('password', 'password_confirmation'),
        });
    };

    return (
        <TenantLayout>
            <Head title="Invitar miembro" />

            <section>
                <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2">
                    <Link href="/app/team">
                        <ArrowLeft className="size-4" />
                        Volver al equipo
                    </Link>
                </Button>
                <Badge variant="secondary" className="mb-3">
                    Nuevo acceso
                </Badge>
                <h1 className="text-3xl font-semibold tracking-tight">Invitar miembro</h1>
                <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                    Crea una cuenta para una persona del gimnasio y define su rol. Podra entrar con este correo y
                    contrasena.
                </p>
            </section>

            <form onSubmit={submit} className="mt-6 grid gap-4 xl:grid-cols-3">
                <div className="space-y-4 xl:col-span-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <UserPlus className="size-4 text-primary" />
                                Datos de la cuenta
                            </CardTitle>
                            <CardDescription>Nombre, correo y contrasena inicial.</CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2 sm:col-span-2">
                                <Label htmlFor="name">Nombre completo</Label>
                                <Input
                                    id="name"
                                    value={form.data.name}
                                    onChange={(event) => form.setData('name', event.target.value)}
                                    placeholder="Ana Torres"
                                />
                                {form.errors.name && <p className="text-xs text-destructive">{form.errors.name}</p>}
                            </div>

                            <div className="space-y-2 sm:col-span-2">
                                <Label htmlFor="email">Correo</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    autoComplete="email"
                                    value={form.data.email}
                                    onChange={(event) => form.setData('email', event.target.value)}
                                    placeholder="ana@gimnasio.test"
                                />
                                {form.errors.email && <p className="text-xs text-destructive">{form.errors.email}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="password">Contrasena</Label>
                                <Input
                                    id="password"
                                    type="password"
                                    autoComplete="new-password"
                                    value={form.data.password}
                                    onChange={(event) => form.setData('password', event.target.value)}
                                    placeholder="Minimo 8 caracteres"
                                />
                                {form.errors.password && (
                                    <p className="text-xs text-destructive">{form.errors.password}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="password_confirmation">Confirmar contrasena</Label>
                                <Input
                                    id="password_confirmation"
                                    type="password"
                                    autoComplete="new-password"
                                    value={form.data.password_confirmation}
                                    onChange={(event) => form.setData('password_confirmation', event.target.value)}
                                    placeholder="Repite la contrasena"
                                />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <ShieldCheck className="size-4 text-primary" />
                                Rol
                            </CardTitle>
                            <CardDescription>Define que puede hacer esta persona.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {roles.map((role) => (
                                <label
                                    key={role.value}
                                    className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-accent/40"
                                >
                                    <input
                                        type="radio"
                                        name="role"
                                        checked={form.data.role === role.value}
                                        onChange={() => form.setData('role', role.value)}
                                        className="mt-1 size-4 accent-primary"
                                    />
                                    <span className="flex-1">
                                        <span className="block text-sm font-medium">{role.label}</span>
                                        <span className="mt-1 block text-xs text-muted-foreground">
                                            {role.description}
                                        </span>
                                    </span>
                                </label>
                            ))}
                            {form.errors.role && <p className="text-xs text-destructive">{form.errors.role}</p>}
                            {form.errors.plan && <p className="text-xs text-destructive">{form.errors.plan}</p>}
                        </CardContent>
                    </Card>

                    <Card className="gap-0 py-4">
                        <CardContent className="text-sm text-muted-foreground">
                            <p className="font-medium text-foreground">Uso del plan</p>
                            <p className="mt-1">
                                {usage.used} de {usage.limit ?? 'ilimitados'} usuarios en uso.
                            </p>
                        </CardContent>
                    </Card>

                    <Button type="submit" className="w-full" disabled={form.processing}>
                        Crear miembro
                    </Button>
                </div>
            </form>
        </TenantLayout>
    );
}
