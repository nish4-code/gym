import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { ArrowRight, Pencil, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { MetricStrip } from '@/components/metric-strip';
import { PageHeader } from '@/components/page-header';
import { RoleBadge } from '@/components/role-badge';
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

export default function TeamIndex({ members, roles, usage, can_create }) {
    const [confirmId, setConfirmId] = useState(null);
    const [inviteOpen, setInviteOpen] = useState(false);
    const percent = usage.limit ? Math.min(100, Math.round((usage.used / usage.limit) * 100)) : 0;

    const form = useForm({
        name: '',
        email: '',
        role: roles[0]?.value ?? '',
        password: '',
        password_confirmation: '',
    });

    const openInvite = () => {
        form.reset();
        form.clearErrors();
        setInviteOpen(true);
    };

    const submit = (event) => {
        event.preventDefault();
        form.post('/app/team', {
            preserveScroll: true,
            onSuccess: () => {
                form.reset('password', 'password_confirmation');
                setInviteOpen(false);
            },
            onFinish: () => form.reset('password', 'password_confirmation'),
        });
    };

    const remove = (id) => {
        router.delete(`/app/team/${id}`, {
            preserveScroll: true,
            onFinish: () => setConfirmId(null),
        });
    };

    return (
        <TenantLayout>
            <Head title="Equipo" />

            <PageHeader
                icon={ShieldCheck}
                eyebrow="Roles y permisos"
                title="Equipo del gimnasio"
                description="Administra quienes pueden entrar al panel y que puede hacer cada rol. Los socios se gestionan desde el modulo de socios."
                actions={
                    can_create ? (
                        <Button onClick={openInvite}>
                            <UserPlus className="size-4" />
                            Invitar miembro
                        </Button>
                    ) : (
                        <Button disabled>
                            <UserPlus className="size-4" />
                            Limite del plan alcanzado
                        </Button>
                    )
                }
            />

            <MetricStrip
                className="mt-6 sm:grid-cols-3"
                items={[
                    {
                        icon: Users,
                        label: 'Equipo',
                        value: members.length,
                        detail: 'Personas con acceso al panel',
                    },
                    {
                        icon: ShieldCheck,
                        label: 'Usuarios del plan',
                        value: usage.limit ? `${usage.used} / ${usage.limit}` : usage.used,
                        detail: 'Cuentas creadas en este gimnasio',
                    },
                    {
                        icon: ShieldCheck,
                        label: 'Capacidad utilizada',
                        value: `${percent}%`,
                        detail: usage.limit ? `${usage.limit - usage.used} plazas libres` : 'Sin limite configurado',
                        tone: percent >= 90 ? 'warning' : 'success',
                    },
                ]}
            />

            <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div>
                        <p className="text-sm font-semibold">Miembros del equipo</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Roles disponibles: administrador, gerente, recepción y entrenador.
                        </p>
                    </div>
                    <Badge variant="outline">{members.length} cuentas</Badge>
                </div>

                {members.length === 0 ? (
                    <div className="p-4">
                        <div className="rounded-lg border border-dashed p-10 text-center">
                            <p className="text-sm font-medium">Todavía no hay miembros en el equipo.</p>
                            <p className="mt-1 text-sm text-muted-foreground">Invita al primero para empezar.</p>
                        </div>
                    </div>
                ) : (
                    <div className="overflow-x-auto px-4 py-3">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <th className="pb-3 pr-4 font-medium">Miembro</th>
                                    <th className="pb-3 pr-4 font-medium">Rol</th>
                                    <th className="pb-3 pr-4 font-medium">Desde</th>
                                    <th className="pb-3 text-right font-medium">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {members.map((member) => (
                                    <tr key={member.id} className="border-b last:border-0">
                                        <td className="py-3 pr-4">
                                            <div className="flex items-center gap-2">
                                                <div>
                                                    <p className="font-medium">{member.name}</p>
                                                    <p className="text-xs text-muted-foreground">{member.email}</p>
                                                </div>
                                                {member.is_self && (
                                                    <Badge variant="secondary" className="text-[10px]">
                                                        Tu
                                                    </Badge>
                                                )}
                                            </div>
                                        </td>
                                        <td className="py-3 pr-4">
                                            <RoleBadge role={member.role} label={member.role_label} />
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {new Date(member.created_at).toLocaleDateString('es')}
                                        </td>
                                        <td className="py-3">
                                            {confirmId === member.id ? (
                                                <div className="flex justify-end gap-2">
                                                    <Button
                                                        size="sm"
                                                        variant="destructive"
                                                        onClick={() => remove(member.id)}
                                                    >
                                                        Confirmar
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={() => setConfirmId(null)}
                                                    >
                                                        Cancelar
                                                    </Button>
                                                </div>
                                            ) : (
                                                <div className="flex justify-end gap-1.5">
                                                    {member.can_update ? (
                                                        <Button variant="outline" size="icon" asChild>
                                                            <Link
                                                                href={`/app/team/${member.id}/edit`}
                                                                aria-label={`Editar ${member.name}`}
                                                                title="Editar usuario"
                                                            >
                                                                <Pencil className="size-4" />
                                                            </Link>
                                                        </Button>
                                                    ) : (
                                                        <Button
                                                            variant="outline"
                                                            size="icon"
                                                            disabled
                                                            aria-label="Sin permiso para editar"
                                                            title="Sin permiso para editar"
                                                        >
                                                            <Pencil className="size-4" />
                                                        </Button>
                                                    )}
                                                    <Button
                                                        variant="outline"
                                                        size="icon"
                                                        disabled={!member.can_delete}
                                                        aria-label={`Eliminar ${member.name}`}
                                                        title={member.can_delete ? 'Eliminar usuario' : 'No se puede eliminar'}
                                                        onClick={() => member.can_delete && setConfirmId(member.id)}
                                                    >
                                                        <Trash2 className="size-4" />
                                                    </Button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {!can_create && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-4 text-sm">
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="size-4 text-primary" />
                        <span>
                            El plan actual permite {usage.limit} usuarios. Amplia el plan para invitar más miembros.
                        </span>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                        <Link href="/app">
                            Ir al panel
                            <ArrowRight className="size-3.5" />
                        </Link>
                    </Button>
                </div>
            )}

            <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Invitar miembro</DialogTitle>
                        <DialogDescription>
                            Crea una cuenta para una persona del gimnasio y define su rol.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submit} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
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
                                <Label htmlFor="password">Contraseña</Label>
                                <Input
                                    id="password"
                                    type="password"
                                    autoComplete="new-password"
                                    value={form.data.password}
                                    onChange={(event) => form.setData('password', event.target.value)}
                                    placeholder="Mínimo 8 caracteres"
                                />
                                {form.errors.password && (
                                    <p className="text-xs text-destructive">{form.errors.password}</p>
                                )}
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="password_confirmation">Confirmar contraseña</Label>
                                <Input
                                    id="password_confirmation"
                                    type="password"
                                    autoComplete="new-password"
                                    value={form.data.password_confirmation}
                                    onChange={(event) =>
                                        form.setData('password_confirmation', event.target.value)
                                    }
                                    placeholder="Repite la contraseña"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label>Rol</Label>
                            <div className="grid gap-2 sm:grid-cols-2">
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
                                            <span className="mt-0.5 block text-xs text-muted-foreground">
                                                {role.description}
                                            </span>
                                        </span>
                                    </label>
                                ))}
                            </div>
                            {form.errors.role && <p className="text-xs text-destructive">{form.errors.role}</p>}
                            {form.errors.plan && <p className="text-xs text-destructive">{form.errors.plan}</p>}
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setInviteOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                <UserPlus className="size-4" />
                                Crear miembro
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </TenantLayout>
    );
}
