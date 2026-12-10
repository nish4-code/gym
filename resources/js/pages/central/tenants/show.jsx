import { useEffect, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Building2,
    Check,
    CheckCircle2,
    CreditCard,
    ExternalLink,
    Eye,
    EyeOff,
    KeyRound,
    Pencil,
    Plus,
    ScrollText,
    ShieldCheck,
    Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { CentralLayout } from '@/layouts/central-layout';
import { RoleBadge, roleLabels } from '@/components/role-badge';
import { StatusBadge, statusLabels } from '@/components/status-badge';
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
import { Select } from '@/components/ui/select';
import { formatCurrency } from '@/lib/format';
import { tenantUrl } from '@/lib/tenant-url';

export default function TenantShow({ tenant, plans, modules, statuses, roles }) {
    const { tenantBaseDomain } = usePage().props;
    const [updatingStatus, setUpdatingStatus] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [userDialogOpen, setUserDialogOpen] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [showPassword, setShowPassword] = useState(false);

    const moduleForm = useForm({
        modules: tenant.modules ?? [],
    });

    const tenantForm = useForm({
        name: tenant.name ?? '',
        slug: tenant.slug ?? '',
        domain: tenant.domain ?? '',
        plan_id: tenant.plan_id ?? plans[0]?.id ?? '',
        status: tenant.status ?? 'active',
    });

    const userForm = useForm({
        name: '',
        email: '',
        role: 'admin',
        password: '',
    });

    useEffect(() => {
        moduleForm.setData('modules', tenant.modules ?? []);
    }, [tenant.id, JSON.stringify(tenant.modules ?? [])]);

    const changeStatus = (status) => {
        if (updatingStatus || tenant.status === status) {
            return;
        }

        setUpdatingStatus(true);
        router.patch(
            `/central/tenants/${tenant.id}/status`,
            { status },
            {
                preserveScroll: true,
                onError: () => toast.error('No se pudo cambiar el estado del cliente.'),
                onFinish: () => setUpdatingStatus(false),
            },
        );
    };

    const openEditTenant = () => {
        tenantForm.setData({
            name: tenant.name ?? '',
            slug: tenant.slug ?? '',
            domain: tenant.domain ?? '',
            plan_id: tenant.plan_id ?? plans[0]?.id ?? '',
            status: tenant.status ?? 'active',
        });
        tenantForm.clearErrors();
        setEditOpen(true);
    };

    const submitEditTenant = (event) => {
        event.preventDefault();
        tenantForm.patch(`/central/tenants/${tenant.id}`, {
            preserveScroll: true,
            onSuccess: () => setEditOpen(false),
        });
    };

    const openCreateUser = () => {
        setEditingUser(null);
        setShowPassword(false);
        userForm.setData({
            name: '',
            email: '',
            role: 'admin',
            password: '',
        });
        userForm.clearErrors();
        setUserDialogOpen(true);
    };

    const openEditUser = (user) => {
        setEditingUser(user);
        setShowPassword(false);
        userForm.setData({
            name: user.name ?? '',
            email: user.email ?? '',
            role: user.role ?? 'admin',
            password: '',
        });
        userForm.clearErrors();
        setUserDialogOpen(true);
    };

    const submitUser = (event) => {
        event.preventDefault();

        if (editingUser) {
            userForm.patch(`/central/tenants/${tenant.id}/users/${editingUser.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    setUserDialogOpen(false);
                    setEditingUser(null);
                },
            });
            return;
        }

        userForm.post(`/central/tenants/${tenant.id}/users`, {
            preserveScroll: true,
            onSuccess: () => setUserDialogOpen(false),
        });
    };

    const toggleModule = (module) => {
        const current = moduleForm.data.modules ?? [];
        const next = current.includes(module) ? current.filter((item) => item !== module) : [...current, module];
        moduleForm.setData('modules', next);
    };

    const saveModules = (event) => {
        event.preventDefault();
        moduleForm.patch(`/central/tenants/${tenant.id}/modules`, { preserveScroll: true });
    };

    return (
        <CentralLayout>
            <Head title={tenant.name} />

            <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2">
                <Link href="/central/tenants">
                    <ArrowLeft className="size-4" />
                    Volver a clientes
                </Link>
            </Button>

            <PageHeader
                icon={Building2}
                eyebrow="Cliente"
                title={tenant.name}
                description={`${tenant.domain ?? `${tenant.slug}.${tenantBaseDomain}`} · Plan ${tenant.plan?.name ?? 'sin plan'} · ${tenant.users.length} usuarios`}
                meta={<StatusBadge status={tenant.status} />}
                actions={
                    <>
                        {tenant.status !== 'active' && (
                            <Button
                                type="button"
                                disabled={updatingStatus}
                                onClick={() => changeStatus('active')}
                            >
                                <CheckCircle2 className="size-4" />
                                Activar cliente
                            </Button>
                        )}
                        <Button type="button" variant="outline" onClick={openEditTenant}>
                            <Pencil className="size-4" />
                            Editar cliente
                        </Button>
                        <Button variant="outline" asChild>
                            <a href={tenantUrl(tenant.slug, tenantBaseDomain, '/login')} target="_blank" rel="noreferrer">
                                <ExternalLink className="size-4" />
                                Abrir sistema
                            </a>
                        </Button>
                    </>
                }
            />

            <div className="mt-6 grid gap-4 xl:grid-cols-3">
                <div className="overflow-hidden rounded-xl border bg-card">
                    <div className="flex items-center justify-between border-b px-4 py-3">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <Building2 className="size-4 text-primary" />
                            Identidad
                        </p>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            onClick={openEditTenant}
                            aria-label="Editar identidad"
                            title="Editar cliente"
                        >
                            <Pencil className="size-3.5" />
                        </Button>
                    </div>
                    <div className="space-y-3 p-4 text-sm">
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-muted-foreground">ID</span>
                            <span className="truncate font-mono text-xs">{tenant.id}</span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-muted-foreground">Slug</span>
                            <span className="font-medium">{tenant.slug}</span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-muted-foreground">Dominio</span>
                            <span className="font-medium">{tenant.domain ?? `${tenant.slug}.${tenantBaseDomain}`}</span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-muted-foreground">Creado</span>
                            <span className="font-medium">{new Date(tenant.created_at).toLocaleDateString('es')}</span>
                        </div>
                    </div>
                </div>

                <div className="overflow-hidden rounded-xl border bg-card">
                    <div className="flex items-center justify-between border-b px-4 py-3">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <CreditCard className="size-4 text-primary" />
                            Plan
                        </p>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            onClick={openEditTenant}
                            aria-label="Cambiar plan"
                            title="Cambiar plan"
                        >
                            <Pencil className="size-3.5" />
                        </Button>
                    </div>
                    <div className="space-y-3 p-4 text-sm">
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-muted-foreground">Nombre</span>
                            <span className="font-medium">{tenant.plan?.name ?? 'Sin plan'}</span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-muted-foreground">Precio</span>
                            <span className="font-medium">
                                {formatCurrency(tenant.plan?.price_cents ?? 0)} / mes
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-muted-foreground">Límite de usuarios</span>
                            <span className="font-medium">{tenant.plan?.max_users ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-muted-foreground">Límite de socios</span>
                            <span className="font-medium">{tenant.plan?.max_members ?? 0}</span>
                        </div>
                    </div>
                </div>

                <div className="overflow-hidden rounded-xl border bg-card">
                    <div className="border-b px-4 py-3">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <ShieldCheck className="size-4 text-primary" />
                            Estado
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">Cambia el estado del sistema del cliente.</p>
                    </div>
                    <div className="grid gap-2 p-4">
                        {statuses.map((status) => (
                            <Button
                                key={status}
                                type="button"
                                variant={tenant.status === status ? 'secondary' : 'outline'}
                                size="sm"
                                className="justify-between"
                                disabled={updatingStatus || tenant.status === status}
                                onClick={() => changeStatus(status)}
                            >
                                <span>{statusLabels[status] ?? status}</span>
                                {tenant.status === status && <Check className="size-3.5 text-primary" />}
                            </Button>
                        ))}
                    </div>
                </div>
            </div>

            <div className="mt-4 grid gap-4 xl:grid-cols-3">
                <div className="overflow-hidden rounded-xl border bg-card xl:col-span-2">
                    <div className="border-b px-4 py-3">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <KeyRound className="size-4 text-primary" />
                            Módulos habilitados
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Los módulos activos definen el menú del cliente.
                        </p>
                    </div>
                    <div className="p-4">
                        <form onSubmit={saveModules} className="space-y-4">
                            <div className="grid gap-2 sm:grid-cols-2">
                                {Object.entries(modules).map(([key, label]) => {
                                    const checked = (moduleForm.data.modules ?? []).includes(key);

                                    return (
                                        <label
                                            key={key}
                                            className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition-colors hover:bg-accent/40"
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
                            {moduleForm.errors.modules && (
                                <p className="text-xs text-destructive">{moduleForm.errors.modules}</p>
                            )}
                            <Button type="submit" disabled={moduleForm.processing}>
                                Guardar módulos
                            </Button>
                        </form>
                    </div>
                </div>

                <div className="overflow-hidden rounded-xl border bg-card">
                    <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
                        <div>
                            <p className="flex items-center gap-2 text-sm font-semibold">
                                <Users className="size-4 text-primary" />
                                Usuarios
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">Cuentas con acceso a este cliente.</p>
                        </div>
                        <Button type="button" variant="outline" size="icon" onClick={openCreateUser} title="Nuevo usuario">
                            <Plus className="size-4" />
                        </Button>
                    </div>
                    <div className="space-y-2 p-4">
                        {tenant.users.length === 0 ? (
                            <p className="text-sm text-muted-foreground">Sin usuarios registrados.</p>
                        ) : (
                            tenant.users.map((user) => (
                                <div key={user.id} className="flex items-start justify-between gap-2 rounded-lg border p-3">
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <p className="truncate text-sm font-medium">{user.name}</p>
                                            <RoleBadge role={user.role} label={roleLabels[user.role] ?? user.role} />
                                        </div>
                                        <p className="mt-1 truncate text-xs text-muted-foreground">{user.email}</p>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon"
                                        className="size-8 shrink-0"
                                        onClick={() => openEditUser(user)}
                                        aria-label={`Editar ${user.name}`}
                                        title="Editar usuario o contraseña"
                                    >
                                        <Pencil className="size-3.5" />
                                    </Button>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="border-b px-4 py-3">
                    <p className="flex items-center gap-2 text-sm font-semibold">
                        <ScrollText className="size-4 text-primary" />
                        Auditoría del cliente
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        Últimas acciones registradas sobre este cliente.
                    </p>
                </div>
                <div className="p-4">
                    {tenant.audit_logs.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Sin acciones registradas.</p>
                    ) : (
                        <div className="space-y-2">
                            {tenant.audit_logs.map((log) => (
                                <div
                                    key={log.id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"
                                >
                                    <div>
                                        <p className="font-medium">{log.action.replaceAll('.', ' ')}</p>
                                        <p className="text-xs text-muted-foreground">
                                            {new Date(log.created_at).toLocaleString('es')} ·{' '}
                                            {log.ip_address ?? 'sin IP'}
                                        </p>
                                    </div>
                                    <Badge variant="outline">{log.actor_type?.split('\\').pop() ?? 'Sistema'}</Badge>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Editar cliente</DialogTitle>
                        <DialogDescription>
                            Actualiza nombre, subdominio, dominio personalizado, plan o estado del gimnasio.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitEditTenant} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="edit-tenant-name">Nombre *</Label>
                            <Input
                                id="edit-tenant-name"
                                value={tenantForm.data.name}
                                onChange={(event) => tenantForm.setData('name', event.target.value)}
                            />
                            {tenantForm.errors.name && <p className="text-xs text-destructive">{tenantForm.errors.name}</p>}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-tenant-slug">Slug (subdominio) *</Label>
                                <Input
                                    id="edit-tenant-slug"
                                    value={tenantForm.data.slug}
                                    onChange={(event) => tenantForm.setData('slug', event.target.value)}
                                />
                                {tenantForm.errors.slug && <p className="text-xs text-destructive">{tenantForm.errors.slug}</p>}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-tenant-domain">Dominio personalizado (opcional)</Label>
                                <Input
                                    id="edit-tenant-domain"
                                    value={tenantForm.data.domain}
                                    onChange={(event) => tenantForm.setData('domain', event.target.value)}
                                    placeholder={`${tenantForm.data.slug || 'cliente'}.${tenantBaseDomain}`}
                                />
                                {tenantForm.errors.domain && <p className="text-xs text-destructive">{tenantForm.errors.domain}</p>}
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-tenant-plan">Plan *</Label>
                                <Select
                                    id="edit-tenant-plan"
                                    value={tenantForm.data.plan_id}
                                    onChange={(event) => tenantForm.setData('plan_id', event.target.value)}
                                >
                                    {plans.map((plan) => (
                                        <option key={plan.id} value={plan.id}>
                                            {plan.name} ({formatCurrency(plan.price_cents)}/mes)
                                        </option>
                                    ))}
                                </Select>
                                {tenantForm.errors.plan_id && <p className="text-xs text-destructive">{tenantForm.errors.plan_id}</p>}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-tenant-status">Estado *</Label>
                                <Select
                                    id="edit-tenant-status"
                                    value={tenantForm.data.status}
                                    onChange={(event) => tenantForm.setData('status', event.target.value)}
                                >
                                    {statuses.map((status) => (
                                        <option key={status} value={status}>
                                            {statusLabels[status] ?? status}
                                        </option>
                                    ))}
                                </Select>
                                {tenantForm.errors.status && <p className="text-xs text-destructive">{tenantForm.errors.status}</p>}
                            </div>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setEditOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={tenantForm.processing}>
                                Guardar cambios
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={userDialogOpen} onOpenChange={setUserDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{editingUser ? 'Editar usuario' : 'Nuevo usuario del cliente'}</DialogTitle>
                        <DialogDescription>
                            {editingUser
                                ? 'Actualiza los datos del usuario o define una nueva contraseña.'
                                : `Crea una cuenta con acceso directo a ${tenant.name}.`}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitUser} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="user-name">Nombre *</Label>
                            <Input
                                id="user-name"
                                value={userForm.data.name}
                                onChange={(event) => userForm.setData('name', event.target.value)}
                            />
                            {userForm.errors.name && <p className="text-xs text-destructive">{userForm.errors.name}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="user-email">Correo electrónico *</Label>
                            <Input
                                id="user-email"
                                type="email"
                                value={userForm.data.email}
                                onChange={(event) => userForm.setData('email', event.target.value)}
                            />
                            {userForm.errors.email && <p className="text-xs text-destructive">{userForm.errors.email}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="user-role">Rol *</Label>
                            <Select
                                id="user-role"
                                value={userForm.data.role}
                                onChange={(event) => userForm.setData('role', event.target.value)}
                            >
                                {roles.map((role) => (
                                    <option key={role.value} value={role.value}>
                                        {role.label}
                                    </option>
                                ))}
                            </Select>
                            {userForm.errors.role && <p className="text-xs text-destructive">{userForm.errors.role}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="user-password">
                                {editingUser ? 'Nueva contraseña (opcional)' : 'Contraseña *'}
                            </Label>
                            <div className="relative">
                                <Input
                                    id="user-password"
                                    type={showPassword ? 'text' : 'password'}
                                    value={userForm.data.password}
                                    onChange={(event) => userForm.setData('password', event.target.value)}
                                    placeholder={editingUser ? 'Dejar vacío para mantener la actual' : 'Mínimo 8 caracteres'}
                                    className="pr-10"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((current) => !current)}
                                    aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                                >
                                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                </button>
                            </div>
                            {userForm.errors.password && <p className="text-xs text-destructive">{userForm.errors.password}</p>}
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setUserDialogOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={userForm.processing}>
                                {editingUser ? 'Guardar cambios' : 'Crear usuario'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </CentralLayout>
    );
}
