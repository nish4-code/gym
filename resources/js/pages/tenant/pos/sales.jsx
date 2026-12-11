import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { Eye, Receipt, RotateCcw, Search, ShoppingBag } from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { buildPosReceipt, ReceiptActions } from '@/components/receipt-actions';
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
import { Select } from '@/components/ui/select';
import { useDebouncedSearch } from '@/hooks/use-debounce';
import { formatCurrency, formatDateTime } from '@/lib/format';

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

export default function PosSales({ sales, filters, methods }) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [method, setMethod] = useState(filters.method ?? '');
    const [from, setFrom] = useState(filters.from ?? '');
    const [to, setTo] = useState(filters.to ?? '');
    const [detailSale, setDetailSale] = useState(null);

    useEffect(() => {
        setSearch(filters.search ?? '');
        setMethod(filters.method ?? '');
        setFrom(filters.from ?? '');
        setTo(filters.to ?? '');
    }, [filters.search, filters.method, filters.from, filters.to]);

    const applyFilters = (next = {}) => {
        router.get(
            '/app/pos/sales',
            {
                search: next.search ?? search,
                method: next.method ?? method,
                from: next.from ?? from,
                to: next.to ?? to,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    useDebouncedSearch(search, filters.search, (value) => applyFilters({ search: value }));

    const hasFilters = Boolean(search || method || from || to);

    const clearFilters = () => {
        setSearch('');
        setMethod('');
        setFrom('');
        setTo('');
        router.get('/app/pos/sales', {}, { preserveState: true, replace: true });
    };

    return (
        <TenantLayout>
            <Head title="Ventas POS" />

            <PageHeader
                icon={Receipt}
                eyebrow="Punto de venta"
                title="Historial de ventas POS"
                description="Consulta, filtra, imprime o envía por WhatsApp las boletas de productos vendidos."
            />

            <div className="mt-5 flex flex-wrap items-center gap-2.5 rounded-xl border bg-card p-3">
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
                        placeholder="Buscar por boleta, cliente o producto"
                        className="pl-9"
                    />
                </form>

                <Select
                    value={method}
                    onChange={(event) => {
                        setMethod(event.target.value);
                        applyFilters({ method: event.target.value });
                    }}
                    className="w-full sm:w-44"
                >
                    <option value="">Todos los métodos</option>
                    {methods.map((item) => (
                        <option key={item.value} value={item.value}>
                            {item.label}
                        </option>
                    ))}
                </Select>

                <Input
                    type="date"
                    value={from}
                    onChange={(event) => {
                        setFrom(event.target.value);
                        applyFilters({ from: event.target.value });
                    }}
                    className="w-full sm:w-40"
                    title="Desde"
                />

                <Input
                    type="date"
                    value={to}
                    onChange={(event) => {
                        setTo(event.target.value);
                        applyFilters({ to: event.target.value });
                    }}
                    className="w-full sm:w-40"
                    title="Hasta"
                />

                {hasFilters && (
                    <Button type="button" variant="outline" size="icon" onClick={clearFilters} title="Limpiar filtros">
                        <RotateCcw className="size-4" />
                    </Button>
                )}
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div>
                        <p className="text-sm font-semibold">Ventas registradas</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {sales.total} {sales.total === 1 ? 'venta encontrada' : 'ventas encontradas'}.
                        </p>
                    </div>
                    <Badge variant="outline">{sales.data.length} en esta página</Badge>
                </div>

                {sales.data.length === 0 ? (
                    <div className="p-4">
                        <EmptyState
                            icon={ShoppingBag}
                            title="No hay ventas con estos filtros"
                            description="Prueba limpiando los filtros o registra una nueva venta desde el Punto de venta."
                        />
                    </div>
                ) : (
                    <div className="overflow-x-auto px-4 py-3">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <th className="pb-3 pr-4 font-medium">Comprobante</th>
                                    <th className="pb-3 pr-4 font-medium">Cliente</th>
                                    <th className="pb-3 pr-4 font-medium">Productos</th>
                                    <th className="pb-3 pr-4 font-medium">Método</th>
                                    <th className="pb-3 pr-4 font-medium">Total</th>
                                    <th className="pb-3 pr-4 font-medium">Atendido por</th>
                                    <th className="pb-3 text-right font-medium">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {sales.data.map((sale) => (
                                    <tr key={sale.id} className="border-b last:border-0">
                                        <td className="py-3 pr-4">
                                            <p className="font-mono text-xs font-medium">{sale.number}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {formatDateTime(sale.sold_at)}
                                            </p>
                                        </td>
                                        <td className="py-3 pr-4">{sale.member_name || 'Cliente de paso'}</td>
                                        <td className="py-3 pr-4 text-xs text-muted-foreground">
                                            {sale.items.map((item) => `${item.quantity}x ${item.product_name}`).join(', ')}
                                        </td>
                                        <td className="py-3 pr-4">
                                            <Badge variant="outline">{sale.payment_method_label}</Badge>
                                            {sale.payment_breakdown && (
                                                <p className="mt-1 text-[11px] text-muted-foreground">
                                                    {sale.payment_breakdown
                                                        .map((part) => `${part.label} ${formatCurrency(part.amount_cents)}`)
                                                        .join(' + ')}
                                                </p>
                                            )}
                                        </td>
                                        <td className="py-3 pr-4 font-semibold">{formatCurrency(sale.total_cents)}</td>
                                        <td className="py-3 pr-4 text-muted-foreground">{sale.user_name || 'Sistema'}</td>
                                        <td className="py-3">
                                            <div className="flex justify-end gap-1.5">
                                                <ReceiptActions receipt={buildPosReceipt(sale)} />
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="icon"
                                                    onClick={() => setDetailSale(sale)}
                                                    aria-label={`Ver detalle de ${sale.number}`}
                                                    title="Ver detalle"
                                                >
                                                    <Eye className="size-4" />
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
                    <Pagination links={sales.links} />
                </div>
            </div>

            <Dialog open={Boolean(detailSale)} onOpenChange={(open) => !open && setDetailSale(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Venta {detailSale?.number}</DialogTitle>
                        <DialogDescription>
                            {detailSale ? formatDateTime(detailSale.sold_at) : ''} ·{' '}
                            {detailSale?.member_name || 'Cliente de paso'}
                        </DialogDescription>
                    </DialogHeader>
                    {detailSale && (
                        <div className="space-y-4 text-sm">
                            <div className="divide-y rounded-lg border">
                                {detailSale.items.map((item, idx) => (
                                    <div key={idx} className="flex items-center justify-between gap-2 px-3 py-2">
                                        <div>
                                            <p className="font-medium">{item.product_name}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {item.quantity} x {formatCurrency(item.unit_price_cents)}
                                            </p>
                                        </div>
                                        <span className="font-semibold">{formatCurrency(item.subtotal_cents)}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2.5">
                                <span className="text-xs text-muted-foreground">
                                    Método: <strong className="text-foreground">{detailSale.payment_method_label}</strong>
                                </span>
                                <span className="text-base font-bold">{formatCurrency(detailSale.total_cents)}</span>
                            </div>
                            <DialogFooter className="flex items-center justify-between sm:justify-between">
                                <div className="flex items-center gap-1.5">
                                    <ReceiptActions receipt={buildPosReceipt(detailSale)} />
                                </div>
                                <Button type="button" variant="outline" onClick={() => setDetailSale(null)}>
                                    Cerrar
                                </Button>
                            </DialogFooter>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </TenantLayout>
    );
}
