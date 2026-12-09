import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Building2,
    Check,
    CreditCard,
    ExternalLink,
    KeyRound,
    ScrollText,
    ShieldCheck,
    Users,
} from 'lucide-react';
import { CentralLayout } from '@/layouts/central-layout';
import { RoleBadge, roleLabels } from '@/components/role-badge';
import { StatusBadge, statusLabels } from '@/components/status-badge';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/format';
import { tenantUrl } from '@/lib/tenant-url';

export default function TenantShow({ tenant, modules, statuses }) {
    const { tenantBaseDomain } = usePage().props;
    const moduleForm = useForm({
        modules: tenant.modules ?? [],
    });

    const changeStatus = (status) => {
        router.patch(`/central/tenants/${tenant.id}/status`, { status }, { preserveScroll: true });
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
                description={`${tenant.domain ?? tenant.slug} · Plan ${tenant.plan?.name ?? 'sin plan'} · ${tenant.users.length} usuarios`}
                meta={<StatusBadge status={tenant.status} />}
                actions={
                    <Button variant="outline" asChild>
                        <a href={tenantUrl(tenant.slug, tenantBaseDomain, '/login')} target="_blank" rel="noreferrer">
                            <ExternalLink className="size-4" />
                            Abrir sistema del cliente
                        </a>
                    </Button>
                }
            />

            <div className="mt-6 grid gap-4 xl:grid-cols-3">
                <div className="overflow-hidden rounded-xl border bg-card">
                    <div className="border-b px-4 py-3">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <Building2 className="size-4 text-primary" />
                            Identidad
                        </p>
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
                            <span className="font-medium">{tenant.domain ?? 'Sin dominio'}</span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-muted-foreground">Creado</span>
                            <span className="font-medium">{new Date(tenant.created_at).toLocaleDateString('es')}</span>
                        </div>
                    </div>
                </div>

                <div className="overflow-hidden rounded-xl border bg-card">
                    <div className="border-b px-4 py-3">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <CreditCard className="size-4 text-primary" />
                            Plan
                        </p>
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
                            <span className="text-muted-foreground">Limite de usuarios</span>
                            <span className="font-medium">{tenant.plan?.max_users ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-muted-foreground">Limite de socios</span>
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
                                className="justify-start"
                                disabled={tenant.status === status}
                                onClick={() => changeStatus(status)}
                            >
                                {statusLabels[status] ?? status}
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
                            Modulos habilitados
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Los modulos activos definen el menu del cliente.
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
                                Guardar modulos
                            </Button>
                        </form>
                    </div>
                </div>

                <div className="overflow-hidden rounded-xl border bg-card">
                    <div className="border-b px-4 py-3">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <Users className="size-4 text-primary" />
                            Usuarios
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">Cuentas con acceso a este tenant.</p>
                    </div>
                    <div className="space-y-2 p-4">
                        {tenant.users.map((user) => (
                            <div key={user.id} className="rounded-lg border p-3">
                                <div className="flex items-center justify-between gap-2">
                                    <p className="text-sm font-medium">{user.name}</p>
                                    <RoleBadge role={user.role} label={roleLabels[user.role] ?? user.role} />
                                </div>
                                <p className="mt-1 truncate text-xs text-muted-foreground">{user.email}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="border-b px-4 py-3">
                    <p className="flex items-center gap-2 text-sm font-semibold">
                        <ScrollText className="size-4 text-primary" />
                        Auditoria del cliente
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        Ultimas acciones registradas sobre este tenant.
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
        </CentralLayout>
    );
}
