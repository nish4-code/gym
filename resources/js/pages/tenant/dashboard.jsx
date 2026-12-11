import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import {
    AlertTriangle,
    ArrowRight,
    Banknote,
    BarChart3,
    CalendarClock,
    CreditCard,
    KeyRound,
    Landmark,
    Package,
    ShoppingBag,
    Smartphone,
    TrendingUp,
    UserCheck,
    UserMinus,
    UserPlus,
    Users,
    Wallet,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { MetricStrip } from '@/components/metric-strip';
import { StatusBadge } from '@/components/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

const methodMeta = {
    cash: { icon: Banknote, bar: 'bg-emerald-500' },
    yape: { icon: Smartphone, bar: 'bg-violet-500' },
    plin: { icon: Smartphone, bar: 'bg-sky-500' },
    card: { icon: CreditCard, bar: 'bg-amber-500' },
    transfer: { icon: Landmark, bar: 'bg-indigo-500' },
    other: { icon: Wallet, bar: 'bg-slate-400' },
};

const planBarColors = [
    'bg-primary',
    'bg-emerald-500',
    'bg-sky-500',
    'bg-violet-500',
    'bg-amber-500',
    'bg-rose-500',
];

function IncomeExpenseChart({ series }) {
    const [hoveredIndex, setHoveredIndex] = useState(null);
    const items = series ?? [];
    const maxValue = Math.max(
        100,
        ...items.map((item) => Math.max(item.income_cents, item.expenses_cents)),
    );
    const activeItem = hoveredIndex !== null ? items[hoveredIndex] : items[items.length - 1];

    return (
        <div className="flex h-full flex-col rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <p className="flex items-center gap-2 text-sm font-semibold">
                        <BarChart3 className="size-4 text-primary" />
                        Ingresos vs gastos (6 meses)
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        Evolución mensual de membresías, ventas POS y egresos.
                    </p>
                </div>
                <div className="flex items-center gap-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <span className="size-2.5 rounded-xs bg-emerald-500" />
                        Ingresos
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <span className="size-2.5 rounded-xs bg-rose-400" />
                        Gastos
                    </span>
                    <Link href="/app/finances" className="font-medium text-primary hover:underline">
                        Ver anual
                    </Link>
                </div>
            </div>

            {activeItem && (
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-lg bg-muted/40 px-3 py-2 text-xs">
                    <span className="font-semibold text-foreground">{activeItem.label}</span>
                    <span className="text-emerald-700 dark:text-emerald-400">
                        Ingresos: <strong>{formatCurrency(activeItem.income_cents)}</strong>
                    </span>
                    <span className="text-rose-700 dark:text-rose-400">
                        Gastos: <strong>{formatCurrency(activeItem.expenses_cents)}</strong>
                    </span>
                    <span className="text-muted-foreground">
                        Neto:{' '}
                        <strong className={cn(activeItem.net_cents >= 0 ? 'text-foreground' : 'text-rose-600')}>
                            {formatCurrency(activeItem.net_cents)}
                        </strong>
                    </span>
                </div>
            )}

            <div className="mt-5 grid flex-1 grid-cols-6 items-end gap-2 pt-4 sm:gap-4">
                {items.map((item, index) => {
                    const incomePct = Math.max(4, Math.round((item.income_cents / maxValue) * 100));
                    const expensePct = Math.max(item.expenses_cents > 0 ? 4 : 0, Math.round((item.expenses_cents / maxValue) * 100));
                    const isFocused = hoveredIndex === index;

                    return (
                        <div
                            key={item.key}
                            onMouseEnter={() => setHoveredIndex(index)}
                            onMouseLeave={() => setHoveredIndex(null)}
                            className={cn(
                                'flex h-44 cursor-pointer flex-col items-center justify-end rounded-lg px-1 pt-2 transition-colors',
                                isFocused ? 'bg-muted/50' : 'hover:bg-muted/30',
                            )}
                        >
                            <div className="flex h-32 w-full items-end justify-center gap-1.5">
                                <div
                                    style={{ height: `${item.income_cents > 0 ? incomePct : 2}%` }}
                                    className="w-3.5 rounded-t-md bg-emerald-500 transition-all sm:w-5"
                                    title={`Ingresos: ${formatCurrency(item.income_cents)}`}
                                />
                                <div
                                    style={{ height: `${expensePct}%` }}
                                    className="w-3.5 rounded-t-md bg-rose-400 transition-all sm:w-5"
                                    title={`Gastos: ${formatCurrency(item.expenses_cents)}`}
                                />
                            </div>
                            <span className="mt-2 text-[11px] font-medium text-muted-foreground">{item.label}</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function PaymentMethodsCard({ incomeSummary }) {
    const methods = incomeSummary?.by_method ?? [];
    const total = Math.max(1, incomeSummary?.month_total_cents ?? 0);

    return (
        <div className="flex h-full flex-col rounded-xl border bg-card p-5">
            <div className="flex items-start justify-between gap-2">
                <div>
                    <p className="flex items-center gap-2 text-sm font-semibold">
                        <Wallet className="size-4 text-primary" />
                        Ingresos por método (mes)
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        Membresías + ventas POS acumulados este mes.
                    </p>
                </div>
                <span className="text-sm font-bold text-foreground">
                    {formatCurrency(incomeSummary?.month_total_cents ?? 0)}
                </span>
            </div>

            <div className="mt-4 flex-1 space-y-3">
                {methods.map((item) => {
                    const meta = methodMeta[item.method] ?? methodMeta.other;
                    const Icon = meta.icon;
                    const pct = incomeSummary?.month_total_cents > 0 ? Math.round((item.month_cents / total) * 100) : 0;

                    return (
                        <div key={item.method} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                                    <Icon className="size-3.5 text-muted-foreground" />
                                    {item.label}
                                </span>
                                <span className="text-muted-foreground">
                                    <strong className="text-foreground">{formatCurrency(item.month_cents)}</strong>
                                    <span className="ml-1.5 text-[11px]">({pct}%)</span>
                                </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-muted">
                                <div
                                    style={{ width: `${Math.max(item.month_cents > 0 ? 3 : 0, pct)}%` }}
                                    className={cn('h-full rounded-full transition-all', meta.bar)}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>

            <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                <span>Hoy: {formatCurrency(incomeSummary?.today_total_cents ?? 0)}</span>
                <span>
                    Membresías {formatCurrency(incomeSummary?.month_memberships_cents ?? 0)} · POS{' '}
                    {formatCurrency(incomeSummary?.month_pos_cents ?? 0)}
                </span>
            </div>
        </div>
    );
}

function AttendanceChart({ series }) {
    const [hoveredIndex, setHoveredIndex] = useState(null);
    const items = series ?? [];
    const maxCount = Math.max(1, ...items.map((item) => item.count));
    const total14 = items.reduce((sum, item) => sum + item.count, 0);
    const avgDaily = items.length > 0 ? Math.round((total14 / items.length) * 10) / 10 : 0;
    const peak = items.reduce((best, item) => (item.count > best.count ? item : best), { count: 0, label: '-' });
    const activeItem = hoveredIndex !== null ? items[hoveredIndex] : items[items.length - 1];

    return (
        <div className="flex h-full flex-col rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <p className="flex items-center gap-2 text-sm font-semibold">
                        <UserCheck className="size-4 text-primary" />
                        Asistencia diaria (últimos 14 días)
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        Promedio {avgDaily} ingresos/día · Pico {peak.count} ({peak.label})
                    </p>
                </div>
                <Link href="/app/access" className="text-xs font-medium text-primary hover:underline">
                    Ir a asistencia
                </Link>
            </div>

            {activeItem && (
                <div className="mt-3 flex items-center justify-between rounded-lg bg-muted/40 px-3 py-1.5 text-xs">
                    <span className="font-medium text-foreground">
                        {activeItem.short_day} {activeItem.label}
                    </span>
                    <span className="font-semibold text-primary">
                        {activeItem.count} {activeItem.count === 1 ? 'entrada' : 'entradas'}
                    </span>
                </div>
            )}

            <div className="mt-4 grid flex-1 grid-cols-14 items-end gap-1 pt-2 sm:gap-1.5">
                {items.map((item, index) => {
                    const heightPct = item.count > 0 ? Math.max(10, Math.round((item.count / maxCount) * 100)) : 4;
                    const isToday = index === items.length - 1;
                    const isHovered = hoveredIndex === index;

                    return (
                        <div
                            key={item.date}
                            onMouseEnter={() => setHoveredIndex(index)}
                            onMouseLeave={() => setHoveredIndex(null)}
                            className="flex h-36 cursor-pointer flex-col items-center justify-end"
                            title={`${item.short_day} ${item.label}: ${item.count} entradas`}
                        >
                            <div className="flex h-28 w-full items-end justify-center">
                                <div
                                    style={{ height: `${heightPct}%` }}
                                    className={cn(
                                        'w-full max-w-6 rounded-t-md transition-all',
                                        isToday
                                            ? 'bg-primary'
                                            : isHovered
                                              ? 'bg-primary/80'
                                              : item.count > 0
                                                ? 'bg-primary/40'
                                                : 'bg-muted',
                                    )}
                                />
                            </div>
                            <span
                                className={cn(
                                    'mt-1.5 text-[10px]',
                                    isToday ? 'font-bold text-primary' : 'text-muted-foreground',
                                )}
                            >
                                {item.label.slice(0, 2)}
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function PlanDistributionCard({ plans, lowStockItems }) {
    const items = plans ?? [];

    return (
        <div className="flex h-full flex-col justify-between gap-4 rounded-xl border bg-card p-5">
            <div>
                <div className="flex items-start justify-between gap-2">
                    <div>
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <Users className="size-4 text-primary" />
                            Clientes por plan vigente
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Distribución de membresías activas hoy.
                        </p>
                    </div>
                    <Link href="/app/membership-plans" className="text-xs font-medium text-primary hover:underline">
                        Planes
                    </Link>
                </div>

                {items.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">
                        Aún no hay membresías vigentes registradas.
                    </p>
                ) : (
                    <div className="mt-4 space-y-3">
                        {items.map((plan, index) => (
                            <div key={plan.name} className="space-y-1">
                                <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="truncate font-medium text-foreground">{plan.name}</span>
                                    <span className="shrink-0 text-muted-foreground">
                                        <strong className="text-foreground">{plan.count}</strong> ({plan.percentage}%)
                                    </span>
                                </div>
                                <div className="h-2 overflow-hidden rounded-full bg-muted">
                                    <div
                                        style={{ width: `${Math.max(4, plan.percentage)}%` }}
                                        className={cn('h-full rounded-full', planBarColors[index % planBarColors.length])}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {(lowStockItems?.length ?? 0) > 0 && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
                    <div className="flex items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                            <Package className="size-3.5" />
                            Stock bajo ({lowStockItems.length})
                        </p>
                        <Link href="/app/pos" className="text-[11px] font-medium text-primary hover:underline">
                            Reponer
                        </Link>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                        {lowStockItems.map((item) => (
                            <Badge key={item.id} variant="warning" className="text-[11px]">
                                {item.name}: {item.stock}
                            </Badge>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

export default function TenantDashboard({
    tenant,
    user,
    memberStats,
    billingStats,
    financeStats,
    incomeSummary,
    monthlySeries,
    attendanceSeries,
    planDistribution,
    expiringMembers,
    pendingPaymentMembers,
    absentMembers,
    lowStockItems,
    accessStats,
}) {
    const enabled = tenant?.modules ?? [];
    const canViewMembers = user?.permissions?.view_members;
    const canViewBilling = user?.permissions?.view_billing;
    const canViewAccess = user?.permissions?.view_access;
    const canViewReports = user?.permissions?.view_reports;

    const topKpis = [
        canViewBilling &&
            financeStats && {
                icon: TrendingUp,
                label: 'Ingresos de hoy',
                value: formatCurrency(financeStats.today_income_cents),
                detail: `Mes: ${formatCurrency(financeStats.month_income_cents)}`,
                tone: 'success',
            },
        canViewBilling &&
            financeStats && {
                icon: Banknote,
                label: 'Balance neto (mes)',
                value: formatCurrency(financeStats.month_net_cents),
                detail: `Gastos ${formatCurrency(financeStats.month_expenses_cents)} · Personal ${formatCurrency(financeStats.month_staff_expenses_cents)}`,
                tone: financeStats.month_net_cents >= 0 ? 'primary' : 'danger',
            },
        canViewMembers &&
            memberStats && {
                icon: Users,
                label: 'Clientes activos',
                value: memberStats.active,
                detail: `+${memberStats.new_this_month ?? 0} este mes · ${memberStats.expiring} por vencer`,
                tone: memberStats.expiring > 0 ? 'warning' : 'primary',
            },
        canViewAccess &&
            accessStats && {
                icon: UserCheck,
                label: 'Asistencias hoy',
                value: accessStats.today_granted,
                detail: `${accessStats.unique_members} clientes distintos`,
                tone: 'primary',
            },
    ].filter(Boolean);

    return (
        <TenantLayout>
            <Head title="Panel del gimnasio" />

            <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card px-5 py-4">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{tenant?.name}</h1>
                        <StatusBadge status={tenant?.status} />
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                        Hola, {user?.name}. Vista general del negocio, métricas y alertas de hoy.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {canViewMembers && (
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/app/members">
                                <UserPlus className="size-4" />
                                Clientes
                            </Link>
                        </Button>
                    )}
                    {canViewAccess && (
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/app/access">
                                <KeyRound className="size-4" />
                                Asistencia
                            </Link>
                        </Button>
                    )}
                    {canViewBilling && (
                        <>
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/app/pos">
                                    <ShoppingBag className="size-4" />
                                    POS
                                </Link>
                            </Button>
                            <Button size="sm" asChild>
                                <Link href="/app/invoices">
                                    <Wallet className="size-4" />
                                    Cobros
                                </Link>
                            </Button>
                        </>
                    )}
                    {enabled.includes('reports') && canViewReports && (
                        <Button variant="ghost" size="sm" asChild>
                            <Link href="/app/reports">
                                Informes
                                <ArrowRight className="size-3.5" />
                            </Link>
                        </Button>
                    )}
                </div>
            </section>

            {topKpis.length > 0 && <MetricStrip className="mt-5" items={topKpis} />}

            {canViewBilling && (monthlySeries?.length > 0 || incomeSummary) && (
                <section className="mt-5 grid gap-4 lg:grid-cols-12">
                    <div className="lg:col-span-7">
                        <IncomeExpenseChart series={monthlySeries} />
                    </div>
                    <div className="lg:col-span-5">
                        <PaymentMethodsCard incomeSummary={incomeSummary} />
                    </div>
                </section>
            )}

            {(attendanceSeries?.length > 0 || planDistribution?.length > 0 || lowStockItems?.length > 0) && (
                <section className="mt-5 grid gap-4 lg:grid-cols-12">
                    {canViewAccess && attendanceSeries?.length > 0 && (
                        <div className="lg:col-span-7">
                            <AttendanceChart series={attendanceSeries} />
                        </div>
                    )}
                    {canViewMembers && (
                        <div className={cn(canViewAccess && attendanceSeries?.length > 0 ? 'lg:col-span-5' : 'lg:col-span-12')}>
                            <PlanDistributionCard plans={planDistribution} lowStockItems={lowStockItems} />
                        </div>
                    )}
                </section>
            )}

            <section className="mt-5 grid gap-4 xl:grid-cols-3">
                {canViewMembers && (
                    <div className="overflow-hidden rounded-xl border border-amber-500/35 bg-card">
                        <div className="flex items-center justify-between gap-2 border-b border-amber-500/20 bg-amber-500/10 px-4 py-3">
                            <p className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
                                <CalendarClock className="size-4 text-amber-700 dark:text-amber-300" />
                                Próximos a vencer (7d)
                            </p>
                            <Link
                                href="/app/members?segment=expiring_soon"
                                className="text-xs font-medium text-amber-900 hover:underline dark:text-amber-200"
                            >
                                Ver ({memberStats?.expiring ?? 0})
                            </Link>
                        </div>
                        {(expiringMembers?.length ?? 0) === 0 ? (
                            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                                No hay membresías por vencer esta semana.
                            </p>
                        ) : (
                            <div className="divide-y">
                                {expiringMembers.map((item) => (
                                    <div
                                        key={item.membership_id}
                                        className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm"
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate font-medium">{item.full_name}</p>
                                            <p className="truncate text-xs text-muted-foreground">
                                                {item.plan_name} · {formatDate(item.ends_on)}
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-2">
                                            <Badge variant={item.days_left <= 2 ? 'destructive' : 'warning'}>
                                                {item.days_left === 0 ? 'Hoy' : `${item.days_left}d`}
                                            </Badge>
                                            <Button size="sm" variant="outline" asChild>
                                                <Link href={`/app/members/${item.member_id}`}>Renovar</Link>
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {canViewBilling && (
                    <div className="overflow-hidden rounded-xl border border-rose-500/35 bg-card">
                        <div className="flex items-center justify-between gap-2 border-b border-rose-500/20 bg-rose-500/10 px-4 py-3">
                            <p className="flex items-center gap-2 text-sm font-semibold text-rose-900 dark:text-rose-200">
                                <AlertTriangle className="size-4 text-rose-700 dark:text-rose-300" />
                                Pagos pendientes
                            </p>
                            <Link
                                href="/app/members?segment=with_debt"
                                className="text-xs font-medium text-rose-900 hover:underline dark:text-rose-200"
                            >
                                Ver todos ({billingStats?.overdue_count ?? 0})
                            </Link>
                        </div>
                        {(pendingPaymentMembers?.length ?? 0) === 0 ? (
                            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                                Todos los recibos están al día.
                            </p>
                        ) : (
                            <div className="divide-y">
                                {pendingPaymentMembers.map((item) => (
                                    <div
                                        key={item.member_id}
                                        className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm"
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate font-medium">{item.full_name}</p>
                                            <p className="truncate text-xs text-muted-foreground">
                                                {item.invoice_number} · {formatDate(item.due_date)}
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-2">
                                            <Badge variant="destructive">
                                                {formatCurrency(item.pending_balance_cents)}
                                            </Badge>
                                            <Button size="sm" asChild>
                                                <Link href={`/app/invoices/${item.invoice_id}`}>Cobrar</Link>
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {canViewMembers && (
                    <div className="overflow-hidden rounded-xl border border-sky-500/35 bg-card">
                        <div className="flex items-center justify-between gap-2 border-b border-sky-500/20 bg-sky-500/10 px-4 py-3">
                            <p className="flex items-center gap-2 text-sm font-semibold text-sky-900 dark:text-sky-200">
                                <UserMinus className="size-4 text-sky-700 dark:text-sky-300" />
                                3+ días sin asistir
                            </p>
                            <Link
                                href="/app/members?segment=absent_3_days"
                                className="text-xs font-medium text-sky-900 hover:underline dark:text-sky-200"
                            >
                                Retención
                            </Link>
                        </div>
                        {(absentMembers?.length ?? 0) === 0 ? (
                            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                                Todos los clientes activos asistieron recientemente.
                            </p>
                        ) : (
                            <div className="divide-y">
                                {absentMembers.map((item) => (
                                    <div
                                        key={item.member_id}
                                        className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm"
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate font-medium">{item.full_name}</p>
                                            <p className="truncate text-xs text-muted-foreground">
                                                {item.last_visit
                                                    ? `Última visita ${formatDate(item.last_visit)}`
                                                    : 'Sin asistencias registradas'}
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-2">
                                            <Badge variant="outline">
                                                {item.days_absent !== null ? `${item.days_absent}d` : 'Nuevo'}
                                            </Badge>
                                            <Button size="sm" variant="outline" asChild>
                                                <Link href={`/app/members/${item.member_id}`}>Ver</Link>
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </section>
        </TenantLayout>
    );
}
