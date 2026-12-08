import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import {
    AlertTriangle,
    ArrowRight,
    Banknote,
    CheckCircle2,
    Eye,
    Receipt,
    Search,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { InvoiceStatusBadge } from '@/components/billing-status-badge';
import { EmptyState } from '@/components/empty-state';
import { MetricStrip } from '@/components/metric-strip';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { formatCurrency, formatDate } from '@/lib/format';

function Pagination({ links }) {
    if (links.length <= 3) {
        return null;
    }

    return (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-1">
            {links.map((link, index) => {
                const label = link.label.replace(/&laquo;|&raquo;/g, '').trim();

                if (!link.url) {
                    return (
                        <span key={index} className="rounded-md px-3 py-1.5 text-sm text-muted-foreground/50">
                            {label}
                        </span>
                    );
                }

                return (
                    <Link
                        key={index}
                        href={link.url}
                        preserveScroll
                        className={
                            link.active
                                ? 'rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground'
                                : 'rounded-md border px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground'
                        }
                    >
                        {label}
                    </Link>
                );
            })}
        </div>
    );
}

export default function InvoicesIndex({ invoices, filters, statuses, stats, can_manage, can_manage_cash }) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [status, setStatus] = useState(filters.status ?? '');

    useEffect(() => {
        setSearch(filters.search ?? '');
        setStatus(filters.status ?? '');
    }, [filters.search, filters.status]);

    const applyFilters = (next = {}) => {
        router.get(
            '/app/invoices',
            {
                search: next.search ?? search,
                status: next.status ?? status,
                member_id: filters.member_id || undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    return (
        <TenantLayout>
            <Head title="Recibos" />

            <PageHeader
                icon={Receipt}
                eyebrow="Cobros y facturacion"
                title="Recibos del gimnasio"
                description="Cada membresia genera un recibo. Registra cobros, controla la morosidad y consulta la caja diaria."
                actions={
                    <>
                        {can_manage_cash && (
                            <Button variant="outline" asChild>
                                <Link href="/app/cash">
                                    <Wallet className="size-4" />
                                    Caja diaria
                                </Link>
                            </Button>
                        )}
                        <Button variant="outline" asChild>
                            <Link href="/app/members">
                                <ArrowRight className="size-4" />
                                Socios
                            </Link>
                        </Button>
                    </>
                }
            />

            <MetricStrip
                className="mt-6"
                items={[
                    {
                        icon: Banknote,
                        label: 'Pendiente',
                        value: formatCurrency(stats.pending_cents),
                        detail: `${stats.pending_count} recibos al corriente`,
                    },
                    {
                        icon: AlertTriangle,
                        label: 'Vencido',
                        value: formatCurrency(stats.overdue_cents),
                        detail: `${stats.overdue_count} ${stats.overdue_count === 1 ? 'recibo sin cobrar' : 'recibos sin cobrar'}`,
                        tone: 'danger',
                    },
                    {
                        icon: TrendingUp,
                        label: 'Cobrado este mes',
                        value: formatCurrency(stats.collected_cents),
                        detail: 'Pagos registrados en el mes',
                        tone: 'success',
                    },
                    {
                        icon: Receipt,
                        label: 'Recibos',
                        value: stats.total,
                        detail: 'Emitidos en este gimnasio',
                    },
                ]}
            />

            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
                <form
                    className="relative min-w-56 flex-1"
                    onSubmit={(event) => {
                        event.preventDefault();
                        applyFilters();
                    }}
                >
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Buscar por recibo, socio o documento"
                        className="pl-9"
                    />
                </form>
                <Select
                    value={status}
                    onChange={(event) => {
                        setStatus(event.target.value);
                        applyFilters({ status: event.target.value });
                    }}
                    className="w-full sm:w-48"
                >
                    <option value="">Todos los estados</option>
                    {statuses.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))}
                </Select>
                <Button type="button" variant="outline" onClick={() => applyFilters()}>
                    Filtrar
                </Button>
                {filters.member_id && (
                    <Badge variant="outline" className="gap-2">
                        Socio: {filters.member_name ?? 'seleccionado'}
                        <Link href="/app/invoices" className="text-primary">
                            Quitar
                        </Link>
                    </Badge>
                )}
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div>
                        <p className="text-sm font-semibold">Listado de recibos</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {invoices.total} {invoices.total === 1 ? 'recibo emitido' : 'recibos emitidos'}.
                        </p>
                    </div>
                    <Badge variant="outline">{invoices.data.length} en esta pagina</Badge>
                </div>

                {invoices.data.length === 0 ? (
                    <div className="p-4">
                        <EmptyState
                            icon={Receipt}
                            title="No hay recibos que coincidan con el filtro"
                            description="Los recibos se generan automaticamente al asignar una membresia."
                        />
                    </div>
                ) : (
                    <div className="overflow-x-auto px-4 py-3">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <th className="pb-3 pr-4 font-medium">Recibo</th>
                                    <th className="pb-3 pr-4 font-medium">Socio</th>
                                    <th className="pb-3 pr-4 font-medium">Concepto</th>
                                    <th className="pb-3 pr-4 font-medium">Vence</th>
                                    <th className="pb-3 pr-4 font-medium">Importe</th>
                                    <th className="pb-3 pr-4 font-medium">Estado</th>
                                    <th className="pb-3 text-right font-medium">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {invoices.data.map((invoice) => (
                                    <tr key={invoice.id} className="border-b last:border-0">
                                        <td className="py-3 pr-4">
                                            <p className="font-mono text-xs font-medium">{invoice.number}</p>
                                            <p className="text-xs text-muted-foreground">
                                                Emitido {formatDate(invoice.issue_date)}
                                            </p>
                                        </td>
                                        <td className="py-3 pr-4">
                                            <p className="font-medium">{invoice.member.full_name}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {invoice.member.document_number}
                                            </p>
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">{invoice.concept}</td>
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {formatDate(invoice.due_date)}
                                        </td>
                                        <td className="py-3 pr-4">
                                            <p className="font-medium">{formatCurrency(invoice.amount_cents)}</p>
                                            {invoice.balance_cents > 0 && invoice.paid_cents > 0 && (
                                                <p className="text-xs text-muted-foreground">
                                                    Saldo {formatCurrency(invoice.balance_cents)}
                                                </p>
                                            )}
                                        </td>
                                        <td className="py-3 pr-4">
                                            <InvoiceStatusBadge
                                                status={invoice.status}
                                                label={invoice.status_label}
                                            />
                                        </td>
                                        <td className="py-3">
                                            <div className="flex justify-end">
                                                <Button variant="outline" size="sm" asChild>
                                                    <Link href={`/app/invoices/${invoice.id}`}>
                                                        <Eye className="size-3.5" />
                                                        Ver
                                                    </Link>
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="px-4 pb-3">
                    <Pagination links={invoices.links} />
                </div>
            </div>

            {can_manage && (
                <div className="mt-4 flex items-start gap-2 rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>
                        Los recibos se emiten automaticamente al asignar una membresia. Los cobros en efectivo se suman
                        a la caja diaria abierta.
                    </span>
                </div>
            )}
        </TenantLayout>
    );
}
