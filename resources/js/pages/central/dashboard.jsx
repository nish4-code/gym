import { Head, Link } from '@inertiajs/react';
import {
    ArrowRight,
    Building2,
    CheckCircle2,
    Clock3,
    CreditCard,
    Layers,
    Plus,
    ScrollText,
    TrendingUp,
    Users,
    Wallet,
} from 'lucide-react';
import { CentralLayout } from '@/layouts/central-layout';
import { StatusBadge } from '@/components/status-badge';
import { MetricStrip } from '@/components/metric-strip';
import { PageHeader } from '@/components/page-header';
import { SectionHeader } from '@/components/section-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/format';

export default function CentralDashboard({ stats, tenants, plans, activity, moduleAdoption }) {
    return (
        <CentralLayout>
            <Head title="Panel central" />

            <PageHeader
                icon={Layers}
                eyebrow="Administración central"
                title="Panel central"
                description="Crea clientes, asigna planes y controla el estado de cada gimnasio desde un único contexto."
                actions={
                    <Button asChild>
                        <Link href="/central/tenants/create">
                            <Plus className="size-4" />
                            Nuevo cliente
                        </Link>
                    </Button>
                }
            />

            <MetricStrip
                className="mt-6"
                items={[
                    {
                        icon: Building2,
                        label: 'Clientes',
                        value: stats.tenants,
                        detail: `${stats.active} activos · ${stats.new_tenants} nuevos este mes`,
                    },
                    {
                        icon: TrendingUp,
                        label: 'MRR',
                        value: formatCurrency(stats.mrr_cents),
                        detail: 'Ingreso recurrente mensual',
                        tone: 'success',
                    },
                    {
                        icon: Users,
                        label: 'Socios',
                        value: stats.members,
                        detail: 'En todos los gimnasios',
                    },
                    {
                        icon: Wallet,
                        label: 'Cobrado este mes',
                        value: formatCurrency(stats.collected_cents),
                        detail: 'Pagos registrados en la plataforma',
                        tone: 'success',
                    },
                    {
                        icon: Clock3,
                        label: 'Pendientes',
                        value: stats.pending,
                        detail: 'Esperando activación',
                        tone: 'warning',
                    },
                    {
                        icon: Layers,
                        label: 'Suspendidos',
                        value: stats.suspended,
                        detail: 'Sin acceso al sistema',
                        tone: 'danger',
                    },
                    {
                        icon: Users,
                        label: 'Usuarios',
                        value: stats.users,
                        detail: 'En todos los tenants',
                    },
                    {
                        icon: CreditCard,
                        label: 'Planes',
                        value: stats.plans,
                        detail: 'Configurados',
                    },
                ]}
            />

            <div className="mt-8 grid gap-4 xl:grid-cols-3">
                <div className="overflow-hidden rounded-xl border bg-card xl:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                        <div>
                            <p className="text-sm font-semibold">Clientes recientes</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Últimos sistemas creados en la plataforma.
                            </p>
                        </div>
                        <Button variant="ghost" size="sm" asChild>
                            <Link href="/central/tenants">
                                Ver todos
                                <ArrowRight className="size-3.5" />
                            </Link>
                        </Button>
                    </div>

                    {tenants.length === 0 ? (
                        <div className="p-4">
                            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                                No hay clientes todavía. Crea el primero para empezar.
                            </div>
                        </div>
                    ) : (
                        <div className="overflow-x-auto px-4 py-3">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                        <th className="pb-3 pr-4 font-medium">Cliente</th>
                                        <th className="pb-3 pr-4 font-medium">Plan</th>
                                        <th className="pb-3 pr-4 font-medium">Estado</th>
                                        <th className="pb-3 text-right font-medium">Acción</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {tenants.map((tenant) => (
                                        <tr key={tenant.id} className="border-b last:border-0">
                                            <td className="py-3 pr-4">
                                                <p className="font-medium">{tenant.name}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    {tenant.domain ?? tenant.slug}
                                                </p>
                                            </td>
                                            <td className="py-3 pr-4 text-muted-foreground">
                                                {tenant.plan?.name ?? 'Sin plan'}
                                            </td>
                                            <td className="py-3 pr-4">
                                                <StatusBadge status={tenant.status} />
                                            </td>
                                            <td className="py-3 text-right">
                                                <Button variant="outline" size="sm" asChild>
                                                    <Link href={`/central/tenants/${tenant.id}`}>Abrir</Link>
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                <div className="overflow-hidden rounded-xl border bg-card">
                    <div className="border-b px-4 py-3">
                        <p className="text-sm font-semibold">Actividad reciente</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Auditoría de acciones del superadministrador.
                        </p>
                    </div>
                    <div className="space-y-3 p-4">
                        {activity.length === 0 ? (
                            <p className="text-sm text-muted-foreground">Sin actividad registrada.</p>
                        ) : (
                            activity.map((log) => (
                                <div key={log.id} className="flex gap-3">
                                    <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                                        <CheckCircle2 className="size-3.5" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium">{log.action}</p>
                                        <p className="truncate text-xs text-muted-foreground">
                                            {log.tenant?.name ?? 'Plataforma'} ·{' '}
                                            {new Date(log.created_at).toLocaleString('es')}
                                        </p>
                                    </div>
                                </div>
                            ))
                        )}
                        <Button variant="outline" size="sm" className="w-full" asChild>
                            <Link href="/central/audit">
                                <ScrollText className="size-3.5" />
                                Ver auditoría
                            </Link>
                        </Button>
                    </div>
                </div>
            </div>

            <SectionHeader
                className="mt-8"
                title="Adopción de modulos"
                description="Cobertura de cada modulo sobre los clientes creados."
            />

            <div className="mt-3 grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 xl:grid-cols-4">
                {moduleAdoption.map((module) => {
                    const percent = stats.tenants > 0 ? Math.round((module.tenants / stats.tenants) * 100) : 0;

                    return (
                        <div key={module.key} className="bg-card p-4">
                            <div className="flex items-center justify-between gap-2 text-sm">
                                <span className="font-medium">{module.label}</span>
                                <span className="text-xs text-muted-foreground">
                                    {module.tenants} de {stats.tenants}
                                </span>
                            </div>
                            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                                <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">{percent}% de adopción</p>
                        </div>
                    );
                })}
            </div>

            <SectionHeader
                className="mt-8"
                title="Planes disponibles"
                description="Limites y modulos que hereda cada cliente."
            />

            <div className="mt-3 overflow-hidden rounded-xl border bg-card">
                <div className="divide-y">
                    {plans.map((plan) => (
                        <div key={plan.id} className="flex flex-wrap items-center gap-4 px-4 py-3">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <CreditCard className="size-5" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="font-medium">{plan.name}</p>
                                <p className="text-xs text-muted-foreground">
                                    {plan.max_users} usuarios · {plan.max_members} socios
                                </p>
                            </div>
                            <Badge variant="outline">{plan.modules.length} modulos</Badge>
                            <p className="text-lg font-semibold tracking-tight">
                                {formatCurrency(plan.price_cents)}
                                <span className="text-sm font-normal text-muted-foreground"> / mes</span>
                            </p>
                        </div>
                    ))}
                </div>
            </div>
        </CentralLayout>
    );
}
