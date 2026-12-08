import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    Banknote,
    BarChart3,
    CalendarCheck,
    CalendarClock,
    ClipboardCheck,
    CreditCard,
    FileText,
    KeyRound,
    LayoutDashboard,
    Megaphone,
    MessageSquare,
    Package,
    Pin,
    Receipt,
    ShieldAlert,
    ShieldCheck,
    TrendingUp,
    UserCheck,
    Users,
    Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { TenantLayout } from '@/layouts/tenant-layout';
import { MetricStrip } from '@/components/metric-strip';
import { SectionHeader } from '@/components/section-header';
import { StatusBadge } from '@/components/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatDateTime } from '@/lib/format';

const moduleIcons = {
    members: Users,
    payments: CreditCard,
    classes: CalendarCheck,
    access: KeyRound,
    reports: BarChart3,
    maintenance: Wrench,
    communication: MessageSquare,
};

const moduleDescriptions = {
    members: 'Altas, renovaciones, congelaciones y bajas.',
    payments: 'Cuotas, recibos, morosidad y cierre de caja.',
    classes: 'Horarios, reservas, aforo y sustituciones.',
    access: 'Control de entrada y registro de asistencias.',
    reports: 'KPIs, retencion y reportes operativos.',
    maintenance: 'Incidencias, inventario y checklists.',
    communication: 'Avisos internos y comunicacion del gimnasio.',
};

function formatTime(value) {
    if (!value) {
        return 'Sin registros';
    }

    return new Date(value).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

export default function TenantDashboard({
    tenant,
    user,
    modules,
    memberStats,
    billingStats,
    classStats,
    accessStats,
    operationsStats,
    announcementStats,
}) {
    const enabled = tenant?.modules ?? [];
    const canViewMembers = user?.permissions?.view_members;
    const canViewBilling = user?.permissions?.view_billing;
    const canViewClasses = user?.permissions?.view_classes;
    const canViewAccess = user?.permissions?.view_access;
    const canViewReports = user?.permissions?.view_reports;
    const canViewOperations =
        user?.permissions?.view_incidents && user?.permissions?.view_inventory && user?.permissions?.view_checklists;
    const canViewAnnouncements = user?.permissions?.view_announcements;
    const moduleHrefs = {
        members: '/app/members',
        payments: '/app/invoices',
        classes: '/app/classes',
        access: '/app/access',
        reports: '/app/reports',
        maintenance: '/app/operations',
        communication: '/app/announcements',
    };

    return (
        <TenantLayout>
            <Head title="Panel del gimnasio" />

            <section className="relative overflow-hidden rounded-2xl border bg-card px-6 py-7 md:px-8">
                <div className="surface-grid pointer-events-none absolute inset-0 opacity-40" />
                <div className="pointer-events-none absolute -right-20 -top-20 size-64 rounded-full bg-primary/15 blur-3xl" />
                <div className="relative flex flex-wrap items-start justify-between gap-6">
                    <div className="max-w-2xl">
                        <Badge variant="success" className="mb-3 gap-1.5">
                            <ShieldCheck className="size-3" />
                            Tenant operativo
                        </Badge>
                        <h1 className="text-3xl font-semibold tracking-tight">{tenant?.name}</h1>
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                            Bienvenido, {user?.name}. Este panel reúne la operación diaria del gimnasio con datos
                            aislados por tenant.
                        </p>
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                            <StatusBadge status={tenant?.status} />
                            <Badge variant="outline">Plan {tenant?.plan?.name ?? 'sin plan'}</Badge>
                            <Badge variant="outline">{enabled.length} modulos activos</Badge>
                        </div>
                    </div>
                    <div className="flex flex-col items-end gap-3">
                        <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                            <LayoutDashboard className="size-7" />
                        </div>
                        {enabled.includes('reports') && canViewReports && (
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/app/reports">
                                    Ver informes
                                    <ArrowRight className="size-3.5" />
                                </Link>
                            </Button>
                        )}
                    </div>
                </div>

                <div className="relative mt-6 grid gap-3 border-t pt-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                        <p className="text-muted-foreground">Tenant ID</p>
                        <p className="mt-0.5 truncate font-mono text-[11px]">{tenant?.id}</p>
                    </div>
                    <div>
                        <p className="text-muted-foreground">Dominio</p>
                        <p className="mt-0.5 truncate font-medium">{tenant?.domain ?? tenant?.slug}</p>
                    </div>
                    <div>
                        <p className="text-muted-foreground">Usuario</p>
                        <p className="mt-0.5 truncate font-medium">{user?.name}</p>
                    </div>
                    <div>
                        <p className="text-muted-foreground">Aislamiento</p>
                        <p className="mt-0.5 font-medium">Activo por tenant</p>
                    </div>
                </div>
            </section>

            {memberStats && canViewMembers && (
                <section className="mt-8">
                    <SectionHeader
                        title="Socios"
                        description="Estado actual de las membresias del gimnasio."
                        href="/app/members"
                        linkLabel="Ver socios"
                    />
                    <MetricStrip
                        className="mt-4"
                        items={[
                            {
                                icon: Users,
                                label: 'Socios',
                                value: memberStats.total,
                                detail: 'Registrados en el gimnasio',
                            },
                            {
                                icon: UserCheck,
                                label: 'Activos',
                                value: memberStats.active,
                                detail: 'Pueden entrenar',
                                tone: 'success',
                            },
                            {
                                icon: Users,
                                label: 'Con membresia',
                                value: memberStats.with_membership,
                                detail: 'Membresias vigentes',
                            },
                            {
                                icon: CalendarClock,
                                label: 'Por vencer',
                                value: memberStats.expiring,
                                detail: 'Proximos 7 dias',
                                tone: 'warning',
                            },
                        ]}
                    />
                </section>
            )}

            {billingStats && canViewBilling && (
                <section className="mt-8">
                    <SectionHeader
                        title="Cobros"
                        description="Recibos pendientes, morosidad y cobros del mes."
                        href="/app/invoices"
                        linkLabel="Ver recibos"
                    />
                    <MetricStrip
                        className="mt-4"
                        items={[
                            {
                                icon: Banknote,
                                label: 'Pendiente',
                                value: formatCurrency(billingStats.pending_cents),
                                detail: 'Recibos al corriente',
                            },
                            {
                                icon: AlertTriangle,
                                label: 'Vencido',
                                value: formatCurrency(billingStats.overdue_cents),
                                detail: `${billingStats.overdue_count} recibos sin cobrar`,
                                tone: 'danger',
                            },
                            {
                                icon: TrendingUp,
                                label: 'Cobrado este mes',
                                value: formatCurrency(billingStats.collected_cents),
                                detail: 'Pagos registrados',
                                tone: 'success',
                            },
                            {
                                icon: Receipt,
                                label: 'Recibos',
                                value: billingStats.total,
                                detail: 'Emitidos en el gimnasio',
                            },
                        ]}
                    />
                </section>
            )}

            {classStats && canViewClasses && (
                <section className="mt-8">
                    <SectionHeader
                        title="Clases"
                        description="Sesiones, reservas y ocupacion del dia."
                        href="/app/classes"
                        linkLabel="Ver agenda"
                    />
                    <MetricStrip
                        className="mt-4"
                        items={[
                            {
                                icon: CalendarCheck,
                                label: 'Sesiones hoy',
                                value: classStats.today_sessions,
                                detail: 'Programadas para hoy',
                            },
                            {
                                icon: UserCheck,
                                label: 'Reservas hoy',
                                value: classStats.today_bookings,
                                detail: 'Plazas confirmadas',
                                tone: 'success',
                            },
                            {
                                icon: TrendingUp,
                                label: 'Ocupacion',
                                value: `${classStats.occupancy}%`,
                                detail: 'Reservas sobre aforo',
                                tone: 'warning',
                            },
                            {
                                icon: CalendarClock,
                                label: 'Proxima semana',
                                value: classStats.week_sessions,
                                detail: `${classStats.active_classes} clases activas`,
                            },
                        ]}
                    />
                </section>
            )}

            {accessStats && canViewAccess && (
                <section className="mt-8">
                    <SectionHeader
                        title="Accesos"
                        description="Entradas validadas y denegadas en el dia."
                        href="/app/access"
                        linkLabel="Control de accesos"
                    />
                    <MetricStrip
                        className="mt-4"
                        items={[
                            {
                                icon: UserCheck,
                                label: 'Permitidos',
                                value: accessStats.today_granted,
                                detail: 'Con membresia vigente',
                                tone: 'success',
                            },
                            {
                                icon: AlertTriangle,
                                label: 'Denegados',
                                value: accessStats.today_denied,
                                detail: 'Sin acceso al gimnasio',
                                tone: 'danger',
                            },
                            {
                                icon: Users,
                                label: 'Socios distintos',
                                value: accessStats.unique_members,
                                detail: 'Con accesos registrados',
                            },
                            {
                                icon: KeyRound,
                                label: 'Ultima entrada',
                                value: formatTime(accessStats.last_entry),
                                detail: accessStats.last_entry
                                    ? formatDateTime(accessStats.last_entry)
                                    : 'Sin registros hoy',
                                tone: 'warning',
                            },
                        ]}
                    />
                </section>
            )}

            {operationsStats && canViewOperations && (
                <section className="mt-8">
                    <SectionHeader
                        title="Operacion diaria"
                        description="Incidencias abiertas, stock bajo y checklists pendientes."
                        href="/app/operations"
                        linkLabel="Ir a operacion"
                    />
                    <MetricStrip
                        className="mt-4"
                        items={[
                            {
                                icon: ClipboardCheck,
                                label: 'Incidencias abiertas',
                                value: operationsStats.open_incidents,
                                detail: 'Pendientes de resolver',
                            },
                            {
                                icon: ShieldAlert,
                                label: 'Incidencias criticas',
                                value: operationsStats.critical_incidents,
                                detail: 'Requieren atencion inmediata',
                                tone: 'danger',
                            },
                            {
                                icon: Package,
                                label: 'Stock bajo',
                                value: operationsStats.low_stock,
                                detail: 'Articulos bajo minimo',
                                tone: 'warning',
                            },
                            {
                                icon: ClipboardCheck,
                                label: 'Checklists pendientes',
                                value: operationsStats.pending_checklists,
                                detail: 'Ejecuciones de hoy sin cerrar',
                            },
                        ]}
                    />
                </section>
            )}

            {announcementStats && canViewAnnouncements && (
                <section className="mt-8">
                    <SectionHeader
                        title="Avisos"
                        description="Comunicacion interna del gimnasio."
                        href="/app/announcements"
                        linkLabel="Ver avisos"
                    />
                    <MetricStrip
                        className="mt-4"
                        items={[
                            {
                                icon: Megaphone,
                                label: 'Publicados',
                                value: announcementStats.published,
                                detail: 'Visibles para el equipo',
                                tone: 'success',
                            },
                            {
                                icon: Pin,
                                label: 'Destacados',
                                value: announcementStats.pinned,
                                detail: 'Avisos fijados arriba',
                                tone: 'warning',
                            },
                            {
                                icon: FileText,
                                label: 'Borradores',
                                value: announcementStats.drafts,
                                detail: 'Pendientes de publicar',
                            },
                            {
                                icon: MessageSquare,
                                label: 'Ultimo aviso',
                                value: announcementStats.latest ?? 'Sin avisos',
                                detail: 'Comunicacion mas reciente',
                            },
                        ]}
                    />
                </section>
            )}

            <section className="mt-10">
                <SectionHeader
                    title="Modulos habilitados"
                    description="Asignados por el superadministrador segun el plan contratado."
                    actions={
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                                toast.info('La configuracion del gimnasio llega en una fase posterior')
                            }
                        >
                            Configurar
                        </Button>
                    }
                />

                <div className="mt-4 divide-y overflow-hidden rounded-xl border bg-card">
                    {enabled.map((module) => {
                        const Icon = moduleIcons[module] ?? LayoutDashboard;
                        const implemented = [
                            'members',
                            'payments',
                            'classes',
                            'access',
                            'reports',
                            'maintenance',
                            'communication',
                        ].includes(module);
                        const ready =
                            (module === 'members' && canViewMembers) ||
                            (module === 'payments' && canViewBilling) ||
                            (module === 'classes' && canViewClasses) ||
                            (module === 'access' && canViewAccess) ||
                            (module === 'reports' && canViewReports) ||
                            (module === 'maintenance' && canViewOperations) ||
                            (module === 'communication' && canViewAnnouncements);
                        const href = moduleHrefs[module] ?? '/app';

                        return (
                            <div
                                key={module}
                                className="flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/30"
                            >
                                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                    <Icon className="size-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <p className="text-sm font-medium">{modules[module] ?? module}</p>
                                        <Badge variant={ready ? 'success' : 'outline'}>
                                            {ready ? 'Disponible' : implemented ? 'Restringido' : 'Fase posterior'}
                                        </Badge>
                                    </div>
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                        {moduleDescriptions[module] ?? 'Modulo del gimnasio.'}
                                    </p>
                                </div>
                                {ready ? (
                                    <Button variant="ghost" size="sm" asChild>
                                        <Link href={href}>
                                            Abrir
                                            <ArrowRight className="size-3.5" />
                                        </Link>
                                    </Button>
                                ) : implemented ? (
                                    <Button variant="ghost" size="sm" disabled>
                                        Sin permiso
                                    </Button>
                                ) : (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => toast.info(`${modules[module]} se habilita en una fase posterior`)}
                                    >
                                        Abrir
                                        <ArrowRight className="size-3.5" />
                                    </Button>
                                )}
                            </div>
                        );
                    })}
                </div>
            </section>

            <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-4 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">Base multitenant activa</span>
                {[
                    'Tenant por subdominio',
                    'Datos filtrados por tenant_id',
                    'Roles por tenant',
                    'Acciones sensibles auditadas',
                ].map((rule) => (
                    <span key={rule} className="inline-flex items-center gap-1">
                        <ShieldCheck className="size-3 text-emerald-600 dark:text-emerald-400" />
                        {rule}
                    </span>
                ))}
            </div>
        </TenantLayout>
    );
}
