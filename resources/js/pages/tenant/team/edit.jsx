import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { AlertTriangle, ArrowLeft, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function TeamEdit({ member, roles, is_self, can_delete }) {
    const [confirming, setConfirming] = useState(false);
    const form = useForm({
        name: member.name,
        email: member.email,
        role: member.role,
        password: '',
        password_confirmation: '',
    });

    const submit = (event) => {
        event.preventDefault();
        form.patch(`/app/team/${member.id}`, {
            preserveScroll: true,
            onFinish: () => form.reset('password', 'password_confirmation'),
        });
    };

    const remove = () => {
        router.delete(`/app/team/${member.id}`);
    };

    return (
        <TenantLayout>
            <Head title={`Editar ${member.name}`} />

            <section>
                <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2">
                    <Link href="/app/team">
                        <ArrowLeft className="size-4" />
                        Volver al equipo
                    </Link>
                </Button>
                <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-3xl font-semibold tracking-tight">{member.name}</h1>
                    {is_self && (
                        <Badge variant="secondary" className="text-[10px]">
                            Tu cuenta
                        </Badge>
                    )}
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                    {member.email} · Ingreso {new Date(member.created_at).toLocaleDateString('es')}
                </p>
            </section>

            <form onSubmit={submit} className="mt-6 grid gap-4 xl:grid-cols-3">
                <div className="space-y-4 xl:col-span-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>Datos de la cuenta</CardTitle>
                            <CardDescription>Actualiza el nombre o el correo de acceso.</CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2 sm:col-span-2">
                                <Label htmlFor="name">Nombre completo</Label>
                                <Input
                                    id="name"
                                    value={form.data.name}
                                    onChange={(event) => form.setData('name', event.target.value)}
                                />
                                {form.errors.name && <p className="text-xs text-destructive">{form.errors.name}</p>}
                            </div>

                            <div className="space-y-2 sm:col-span-2">
                                <Label htmlFor="email">Correo</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    value={form.data.email}
                                    onChange={(event) => form.setData('email', event.target.value)}
                                />
                                {form.errors.email && <p className="text-xs text-destructive">{form.errors.email}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="password">Nueva contrasena</Label>
                                <Input
                                    id="password"
                                    type="password"
                                    autoComplete="new-password"
                                    value={form.data.password}
                                    onChange={(event) => form.setData('password', event.target.value)}
                                    placeholder="Dejar en blanco para conservar"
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
                                    placeholder="Repite la nueva contrasena"
                                />
                            </div>
                        </CardContent>
                    </Card>

                    {can_delete && (
                        <Card className="border-destructive/30">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-destructive">
                                    <AlertTriangle className="size-4" />
                                    Eliminar miembro
                                </CardTitle>
                                <CardDescription>
                                    Esta accion quita el acceso al panel y no se puede deshacer.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {confirming ? (
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button type="button" variant="destructive" onClick={remove}>
                                            <Trash2 className="size-4" />
                                            Confirmar eliminacion
                                        </Button>
                                        <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>
                                            Cancelar
                                        </Button>
                                    </div>
                                ) : (
                                    <Button type="button" variant="outline" onClick={() => setConfirming(true)}>
                                        <Trash2 className="size-4" />
                                        Eliminar miembro
                                    </Button>
                                )}
                            </CardContent>
                        </Card>
                    )}

                    {!can_delete && (
                        <div className="rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
                            {is_self
                                ? 'No puedes eliminar tu propia cuenta.'
                                : 'Este miembro no se puede eliminar en este momento.'}
                        </div>
                    )}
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
                                    className={`flex items-start gap-3 rounded-lg border p-3 transition-colors ${
                                        is_self ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-accent/40'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="role"
                                        checked={form.data.role === role.value}
                                        disabled={is_self}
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
                            {is_self && (
                                <p className="text-xs text-muted-foreground">
                                    No puedes cambiar tu propio rol. Pide a otro administrador que lo haga.
                                </p>
                            )}
                            {form.errors.role && <p className="text-xs text-destructive">{form.errors.role}</p>}
                        </CardContent>
                    </Card>

                    <Button type="submit" className="w-full" disabled={form.processing}>
                        <Save className="size-4" />
                        Guardar cambios
                    </Button>
                </div>
            </form>
        </TenantLayout>
    );
}
