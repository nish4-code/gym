import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowRight,
    Banknote,
    BarChart3,
    CalendarDays,
    CalendarClock,
    Download,
    DoorOpen,
    Receipt,
    ShieldAlert,
    TrendingUp,
    UserCheck,
    UserPlus,
    Users,
    Wallet,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { MetricStrip } from '@/components/metric-strip';
import { PageHeader } from '@/components/page-header';
import { SectionHeader } from '@/components/section-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { formatCurrency, formatDate } from '@/lib/format';

function AlertPanel({ icon: Icon, title, count, tone, children }) {
    const tones = {
        warning: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
        danger: 'bg-destructive/10 text-destructive',
        primary: 'bg-primary/10 text-primary',
    };

    return (
        <div className="flex flex-col overflow-hidden rounded-xl border bg-card">
            <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
                <div className="flex items-center gap-2">
                    <div className={`flex size-8 items-center justify-center rounded-lg ${tones[tone]}`}>
                        <Icon className="size-4" />
                    </div>
                    <p className="text-sm font-semibold">{title}</p>
                </div>
                <Badge variant={count > 0 ? 'warning' : 'outline'}>{count}</Badge>
            </div>
            <div className="p-4">{children}</div>
        </div>
    );
}

function formatTime(value) {
    if (!value) {
        return '';
    }

    return new Date(value).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

export default function ReportsIndex({
    mode,
    year,
    years,
    period,
    periods,
    memberStats,
    billingStats,
    classStats,
    accessStats,
    topClasses,
    series,
    alerts,
    show_members,
    show_billing,
    show_classes,
    show_access,
}) {
    const changePeriod = (value) => {
        router.get('/app/reports', { mode: 'month', period: value }, { preserveState: true, replace: true });
    };

    const changeMode = (nextMode, nextYear = year) => {
        router.get(
            '/app/reports',
            nextMode === 'year' ? { mode: 'year', year: nextYear } : { mode: 'month', period: period.value },
            { preserveState: true, replace: true },
        );
    };

    const metric = show_billing
        ? { key: 'collected_cents', label: 'Cobrado', format: formatCurrency }
        : show_members
          ? { key: 'new_members', label: 'Nuevos socios', format: (value) => `${value}` }
          : { key: 'entries', label: 'Accesos', format: (value) => `${value}` };

    const maxValue = Math.max(1, ...series.map((item) => item[metric.key] ?? 0));

    return (
        <TenantLayout>
            <Head title="Informes" />

            <PageHeader
                icon={BarChart3}
                eyebrow="Informes y KPIs"
                title="Informes del gimnasio"
                description="Evolución de socios, cobros, clases y accesos del periodo seleccionado."
                actions={
                    <>
                        <div className="inline-flex rounded-lg border bg-card p-0.5 text-xs">
                            <button
                                type="button"
                                onClick={() => changeMode('month')}
                                className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                                    mode !== 'year'
                                        ? 'bg-primary text-primary-foreground'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                Mensual
                            </button>
                            <button
                                type="button"
                                onClick={() => changeMode('year')}
                                className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                                    mode === 'year'
                                        ? 'bg-primary text-primary-foreground'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                Anual
                            </button>
                        </div>

                        {mode === 'year' ? (
                            <Select
                                value={String(year)}
                                onChange={(event) => changeMode('year', Number(event.target.value))}
                                className="w-32"
                            >
                                {(years ?? [year]).map((item) => (
                                    <option key={item} value={item}>
                                        Año {item}
                                    </option>
                                ))}
                            </Select>
                        ) : (
                            <Select
                                value={period.value}
                                onChange={(event) => changePeriod(event.target.value)}
                                className="w-48"
                            >
                                {periods.map((option) => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </Select>
                        )}
                        {show_billing && (
                            <Button variant="outline" asChild>
                                <Link href="/app/finances">
                                    <Wallet className="size-4" />
                                    Ingresos y gastos
                                </Link>
                            </Button>
                        )}
                        {show_billing && mode !== 'year' && (
                            <Button variant="outline" asChild>
                                <a href={`/app/reports/export?period=${period.value}`}>
                                    <Download className="size-4" />
                                    Exportar cobros
                                </a>
                            </Button>
                        )}
                    </>
                }
            />

            {memberStats && (
                <>
                    <SectionHeader
                        className="mt-6"
                        title="Socios"
                        description={`Altas y actividad de ${period.label}.`}
                        actions={
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/app/members">
                                    Ver socios
                                    <ArrowRight className="size-3.5" />
                                </Link>
                            </Button>
                        }
                    />
                    <MetricStrip
                        className="mt-3"
                        items={[
                            {
                                icon: UserPlus,
                                label: 'Nuevos socios',
                                value: memberStats.new_members,
                                detail: 'Altas registradas en el mes',
                                tone: 'success',
                            },
                            {
                                icon: Users,
                                label: 'Socios activos',
                                value: memberStats.active_members,
                                detail: `${memberStats.memberships_started} membresías iniciadas`,
                            },
                            {
                                icon: CalendarClock,
                                label: 'Por vencer',
                                value: memberStats.expiring_memberships,
                                detail: 'Membresías que vencen en 7 días',
                                tone: 'warning',
                            },
                            {
                                icon: Receipt,
                                label: 'Periodo',
                                value: period.label,
                                detail: 'Datos consolidados del mes',
                            },
                        ]}
                    />
                </>
            )}

            {billingStats && (
                <>
                    <SectionHeader
                        className="mt-6"
                        title="Cobros"
                        description="Facturación y cobros del periodo."
                        actions={
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/app/invoices">
                                    Ver recibos
                                    <ArrowRight className="size-3.5" />
                                </Link>
                            </Button>
                        }
                    />
                    <MetricStrip
                        className="mt-3"
                        items={[
                            {
                                icon: Receipt,
                                label: 'Facturado',
                                value: formatCurrency(billingStats.invoiced_cents),
                                detail: `${billingStats.invoices_count} recibos emitidos`,
                            },
                            {
                                icon: Banknote,
                                label: 'Cobrado',
                                value: formatCurrency(billingStats.collected_cents),
                                detail: 'Pagos recibidos en el mes',
                                tone: 'success',
                            },
                            {
                                icon: Wallet,
                                label: 'Pendiente',
                                value: formatCurrency(billingStats.pending_cents),
                                detail: 'Saldo de recibos del periodo',
                                tone: 'warning',
                            },
                            {
                                icon: TrendingUp,
                                label: 'Cobrabilidad',
                                value:
                                    billingStats.invoiced_cents > 0
                                        ? `${Math.min(100, Math.round((billingStats.collected_cents / billingStats.invoiced_cents) * 100))}%`
                                        : '0%',
                                detail: 'Cobrado sobre facturado',
                            },
                        ]}
                    />
                </>
            )}

            {classStats && (
                <>
                    <SectionHeader
                        className="mt-6"
                        title="Clases"
                        description="Aforo, reservas y asistencia del periodo."
                        actions={
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/app/classes">
                                    Ver agenda
                                    <ArrowRight className="size-3.5" />
                                </Link>
                            </Button>
                        }
                    />
                    <MetricStrip
                        className="mt-3"
                        items={[
                            {
                                icon: CalendarDays,
                                label: 'Sesiones',
                                value: classStats.sessions,
                                detail: 'Programadas en el mes',
                            },
                            {
                                icon: UserCheck,
                                label: 'Reservas',
                                value: classStats.bookings,
                                detail: `${classStats.capacity} plazas ofertadas`,
                                tone: 'success',
                            },
                            {
                                icon: BarChart3,
                                label: 'Ocupación',
                                value: `${classStats.occupancy}%`,
                                detail: 'Reservas sobre aforo',
                                tone: 'warning',
                            },
                            {
                                icon: TrendingUp,
                                label: 'Asistencia',
                                value: `${classStats.attendance_rate}%`,
                                detail: `${classStats.attended} asistencias y ${classStats.no_shows} ausencias`,
                            },
                        ]}
                    />
                </>
            )}

            {accessStats && (
                <>
                    <SectionHeader
                        className="mt-6"
                        title="Accesos"
                        description="Entradas validadas y denegadas del periodo."
                        actions={
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/app/access">
                                    Control de accesos
                                    <ArrowRight className="size-3.5" />
                                </Link>
                            </Button>
                        }
                    />
                    <MetricStrip
                        className="mt-3"
                        items={[
                            {
                                icon: DoorOpen,
                                label: 'Entradas',
                                value: accessStats.entries,
                                detail: 'Accesos permitidos',
                                tone: 'success',
                            },
                            {
                                icon: ShieldAlert,
                                label: 'Denegados',
                                value: accessStats.denied,
                                detail: 'Intentos sin acceso',
                                tone: 'danger',
                            },
                            {
                                icon: Users,
                                label: 'Socios distintos',
                                value: accessStats.unique_members,
                                detail: 'Con algun acceso en el mes',
                            },
                            {
                                icon: UserCheck,
                                label: 'Afluencia media',
                                value: (accessStats.entries / 30).toFixed(1),
                                detail: 'Entradas por día',
                            },
                        ]}
                    />
                </>
            )}

            <div className="mt-6 grid gap-4 xl:grid-cols-3">
                <div className="overflow-hidden rounded-xl border bg-card xl:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                        <div>
                            <p className="flex items-center gap-2 text-sm font-semibold">
                                <TrendingUp className="size-4 text-primary" />
                                Evolución de los últimos 6 meses
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">{metric.label} por mes.</p>
                        </div>
                    </div>
                    <div className="p-4">
                        <div className="flex h-52 items-end justify-between gap-3">
                            {series.map((item) => {
                                const value = item[metric.key] ?? 0;
                                const height = value > 0 ? Math.max(6, Math.round((value / maxValue) * 100)) : 2;

                                return (
                                    <div
                                        key={item.period}
                                        className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                                    >
                                        <span className="text-xs font-medium text-muted-foreground">
                                            {metric.format(value)}
                                        </span>
                                        <div className="flex w-full flex-1 items-end">
                                            <div
                                                className="w-full rounded-t-md bg-primary/80 transition-all hover:bg-primary"
                                                style={{ height: `${height}%` }}
                                                title={`${item.label}: ${metric.format(value)}`}
                                            />
                                        </div>
                                        <span className="text-xs capitalize text-muted-foreground">{item.label}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                <div className="overflow-hidden rounded-xl border bg-card">
                    <div className="border-b px-4 py-3">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <CalendarDays className="size-4 text-primary" />
                            Clases con más reservas
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">Ranking del periodo seleccionado.</p>
                    </div>
                    <div className="p-4">
                        {topClasses.length === 0 ? (
                            <p className="text-sm text-muted-foreground">Sin reservas registradas en el periodo.</p>
                        ) : (
                            <div className="space-y-3">
                                {topClasses.map((gymClass, index) => (
                                    <div key={gymClass.name} className="flex items-center gap-3">
                                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                                            {index + 1}
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-medium">{gymClass.name}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {gymClass.attended} asistencias
                                            </p>
                                        </div>
                                        <span className="text-sm font-semibold">{gymClass.bookings}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                        {classStats && (
                            <div className="mt-4 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
                                Ocupación media del {classStats.occupancy}% con {classStats.sessions} sesiones.
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <section className="mt-8">
                <div>
                    <h2 className="text-xl font-semibold tracking-tight">Alertas operativas</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Situaciones que requieren atención inmediata.
                    </p>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <AlertPanel
                        icon={CalendarClock}
                        title="Membresías por vencer"
                        count={alerts.expiring.count}
                        tone="warning"
                    >
                        {alerts.expiring.items.length === 0 ? (
                            <p className="text-sm text-muted-foreground">Sin vencimientos proximos.</p>
                        ) : (
                            <div className="space-y-2">
                                {alerts.expiring.items.map((item) => (
                                    <div key={`${item.member}-${item.ends_on}`} className="text-xs">
                                        <p className="font-medium">{item.member}</p>
                                        <p className="text-muted-foreground">
                                            {item.plan} · vence {formatDate(item.ends_on)}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </AlertPanel>

                    {show_billing && (
                        <AlertPanel
                            icon={Receipt}
                            title="Recibos vencidos"
                            count={alerts.overdue.count}
                            tone="danger"
                        >
                            {alerts.overdue.items.length === 0 ? (
                                <p className="text-sm text-muted-foreground">Sin recibos vencidos.</p>
                            ) : (
                                <div className="space-y-2">
                                    {alerts.overdue.items.map((item) => (
                                        <div key={item.number} className="text-xs">
                                            <p className="font-medium">{item.member}</p>
                                            <p className="text-muted-foreground">
                                                {item.number} · {formatCurrency(item.balance_cents)}
                                            </p>
                                        </div>
                                    ))}
                                    <p className="text-xs font-medium text-destructive">
                                        Total {formatCurrency(alerts.overdue.amount_cents)}
                                    </p>
                                </div>
                            )}
                        </AlertPanel>
                    )}

                    {show_access && (
                        <AlertPanel
                            icon={ShieldAlert}
                            title="Accesos denegados hoy"
                            count={alerts.denied.count}
                            tone="danger"
                        >
                            {alerts.denied.items.length === 0 ? (
                                <p className="text-sm text-muted-foreground">Sin accesos denegados hoy.</p>
                            ) : (
                                <div className="space-y-2">
                                    {alerts.denied.items.map((item, index) => (
                                        <div key={`${item.member}-${index}`} className="text-xs">
                                            <p className="font-medium">{item.member}</p>
                                            <p className="text-muted-foreground">
                                                {item.reason} · {formatTime(item.checked_in_at)}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </AlertPanel>
                    )}

                    {show_classes && (
                        <AlertPanel
                            icon={CalendarDays}
                            title="Sesiones completas hoy"
                            count={alerts.full_sessions.count}
                            tone="primary"
                        >
                            {alerts.full_sessions.items.length === 0 ? (
                                <p className="text-sm text-muted-foreground">Sin sesiones completas hoy.</p>
                            ) : (
                                <div className="space-y-2">
                                    {alerts.full_sessions.items.map((item, index) => (
                                        <div key={`${item.name}-${index}`} className="text-xs">
                                            <p className="font-medium">{item.name}</p>
                                            <p className="text-muted-foreground">
                                                {formatTime(item.starts_at)} · aforo {item.capacity}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </AlertPanel>
                    )}
                </div>
            </section>
        </TenantLayout>
    );
}
