import { Head, Link, router, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { useDebouncedSearch } from '@/hooks/use-debounce';
import {
    AlertTriangle,
    ArrowRight,
    Banknote,
    CheckCircle2,
    CreditCard,
    Eye,
    Landmark,
    Plus,
    Receipt,
    Search,
    ShoppingBag,
    Smartphone,
    Split,
    Trash2,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { InvoiceStatusBadge } from '@/components/billing-status-badge';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { QuickPayDialog } from '@/components/quick-pay-dialog';
import { buildInvoiceReceipt, ReceiptActions } from '@/components/receipt-actions';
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
import { formatCurrency, formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

const methodIcons = {
    cash: Banknote,
    yape: Smartphone,
    plin: Smartphone,
    card: CreditCard,
    transfer: Landmark,
    other: Wallet,
};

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

export default function InvoicesIndex({
    invoices,
    filters,
    statuses,
    methods,
    stats,
    income_summary,
    can_manage,
    can_manage_cash,
}) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [status, setStatus] = useState(filters.status ?? '');
    const [payingInvoice, setPayingInvoice] = useState(null);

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
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    useDebouncedSearch(search, filters.search, (value) => applyFilters({ search: value }));

    return (
        <TenantLayout>
            <Head title="Cobros y recibos" />

            <PageHeader
                icon={Receipt}
                eyebrow="Cobros y facturación"
                title="Cobros y recibos"
                description="Cobra en un clic con Efectivo, Yape, Plin, Tarjeta o pago mixto y genera boletas PDF."
            />

            <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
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
                        placeholder="Buscar por recibo, cliente o documento"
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
                {filters.member_id && (
                    <Badge variant="outline" className="gap-2">
                        Cliente: {filters.member_name ?? 'seleccionado'}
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
                    <Badge variant="outline">{invoices.data.length} en esta página</Badge>
                </div>

                {invoices.data.length === 0 ? (
                    <div className="p-4">
                        <EmptyState
                            icon={Receipt}
                            title="No hay recibos que coincidan con el filtro"
                            description="Los recibos se generan automaticamente al asignar una membresía."
                        />
                    </div>
                ) : (
                    <div className="overflow-x-auto px-4 py-3">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <th className="pb-3 pr-4 font-medium">Recibo</th>
                                    <th className="pb-3 pr-4 font-medium">Cliente</th>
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
                                            <div className="flex justify-end gap-1.5">
                                                {(() => {
                                                    const canPay =
                                                        can_manage &&
                                                        invoice.balance_cents > 0 &&
                                                        invoice.status !== 'cancelled';
                                                    const canReceipt = invoice.status !== 'cancelled';

                                                    return (
                                                        <>
                                                            <Button
                                                                type="button"
                                                                variant={canPay ? 'default' : 'outline'}
                                                                size="icon"
                                                                disabled={!canPay}
                                                                onClick={() => setPayingInvoice(invoice)}
                                                                aria-label={
                                                                    canPay
                                                                        ? `Cobrar ${invoice.number}`
                                                                        : `Sin saldo pendiente en ${invoice.number}`
                                                                }
                                                                title={canPay ? 'Cobrar' : 'Sin saldo pendiente'}
                                                            >
                                                                <Banknote className="size-4" />
                                                            </Button>
                                                            <ReceiptActions
                                                                receipt={buildInvoiceReceipt(invoice)}
                                                                disabled={!canReceipt}
                                                            />
                                                        </>
                                                    );
                                                })()}
                                                <Button variant="outline" size="icon" asChild>
                                                    <Link
                                                        href={`/app/invoices/${invoice.id}`}
                                                        aria-label={`Ver detalle de ${invoice.number}`}
                                                        title="Ver detalle"
                                                    >
                                                        <Eye className="size-4" />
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
                        Los recibos se emiten automáticamente al asignar una membresía. Los cobros en efectivo se suman
                        a la caja de efectivo abierta.
                    </span>
                </div>
            )}

            <QuickPayDialog
                invoice={payingInvoice}
                methods={methods ?? []}
                onClose={() => setPayingInvoice(null)}
            />
        </TenantLayout>
    );
}
