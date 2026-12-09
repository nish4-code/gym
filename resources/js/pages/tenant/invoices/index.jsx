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
import { MetricStrip } from '@/components/metric-strip';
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

function QuickPayDialog({ invoice, methods, onClose }) {
    const [mode, setMode] = useState('single');
    const [singleMethod, setSingleMethod] = useState('cash');
    const [singleAmount, setSingleAmount] = useState('');
    const [singleReference, setSingleReference] = useState('');
    const [mixedLines, setMixedLines] = useState([
        { method: 'cash', amount: '', reference: '' },
        { method: 'yape', amount: '', reference: '' },
    ]);
    const [localError, setLocalError] = useState('');

    const form = useForm({});

    useEffect(() => {
        if (!invoice) {
            return;
        }

        const fullAmount = (invoice.balance_cents / 100).toFixed(2);
        setMode('single');
        setSingleMethod('cash');
        setSingleAmount(fullAmount);
        setSingleReference('');
        setMixedLines([
            { method: 'cash', amount: '', reference: '' },
            { method: 'yape', amount: fullAmount, reference: '' },
        ]);
        setLocalError('');
        form.clearErrors();
    }, [invoice?.id]);

    if (!invoice) {
        return null;
    }

    const primaryMethods = methods.filter((item) => item.value !== 'other');
    const singleCents = Math.round(Number(singleAmount || 0) * 100);
    const mixedTotalCents = mixedLines.reduce((sum, line) => sum + Math.round(Number(line.amount || 0) * 100), 0);
    const activeTotalCents = mode === 'mixed' ? mixedTotalCents : singleCents;
    const remainingCents = invoice.balance_cents - mixedTotalCents;

    const updateLine = (index, field, value) => {
        setLocalError('');
        setMixedLines((current) =>
            current.map((line, itemIndex) => (itemIndex === index ? { ...line, [field]: value } : line)),
        );
    };

    const fillRemaining = (index) => {
        const othersCents = mixedLines.reduce(
            (sum, line, itemIndex) => (itemIndex === index ? sum : sum + Math.round(Number(line.amount || 0) * 100)),
            0,
        );
        const rest = Math.max(0, invoice.balance_cents - othersCents);
        updateLine(index, 'amount', (rest / 100).toFixed(2));
    };

    const addLine = () => {
        if (mixedLines.length >= 5) {
            return;
        }

        setMixedLines((current) => [...current, { method: 'plin', amount: '', reference: '' }]);
    };

    const removeLine = (index) => {
        if (mixedLines.length <= 2) {
            return;
        }

        setMixedLines((current) => current.filter((_, itemIndex) => itemIndex !== index));
    };

    const submit = (event) => {
        event.preventDefault();
        setLocalError('');

        if (mode === 'single') {
            if (singleCents <= 0) {
                setLocalError('Ingresa un monto mayor a 0.');
                return;
            }

            if (singleCents > invoice.balance_cents) {
                setLocalError('El monto supera el saldo pendiente.');
                return;
            }

            form.transform(() => ({
                amount_cents: singleCents,
                method: singleMethod,
                reference: singleReference.trim() || null,
            }));
        } else {
            const validLines = mixedLines
                .map((line) => ({
                    method: line.method,
                    amount_cents: Math.round(Number(line.amount || 0) * 100),
                    reference: line.reference.trim() || null,
                }))
                .filter((line) => line.amount_cents > 0);

            if (validLines.length < 2) {
                setLocalError('En pago mixto ingresa montos en al menos 2 métodos.');
                return;
            }

            const total = validLines.reduce((sum, line) => sum + line.amount_cents, 0);

            if (total > invoice.balance_cents) {
                setLocalError('La suma de los pagos supera el saldo pendiente.');
                return;
            }

            form.transform(() => ({
                payments: validLines,
            }));
        }

        form.post(`/app/invoices/${invoice.id}/payments`, {
            preserveScroll: true,
            onSuccess: () => onClose(),
        });
    };

    const serverError = form.errors.amount_cents || form.errors.payments || form.errors.method;

    return (
        <Dialog open={Boolean(invoice)} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Cobrar a {invoice.member.full_name}</DialogTitle>
                    <DialogDescription>
                        {invoice.concept} · Recibo {invoice.number}
                    </DialogDescription>
                </DialogHeader>

                <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-4 py-3">
                    <div>
                        <p className="text-xs text-muted-foreground">Saldo pendiente</p>
                        <p className="text-2xl font-bold tracking-tight">{formatCurrency(invoice.balance_cents)}</p>
                    </div>
                    <Badge variant="outline">Total {formatCurrency(invoice.amount_cents)}</Badge>
                </div>

                <form onSubmit={submit} className="space-y-4">
                    <div className="space-y-2">
                        <Label>Forma de pago</Label>
                        <div className="grid grid-cols-3 gap-2">
                            {primaryMethods.map((item) => {
                                const Icon = methodIcons[item.value] ?? Wallet;
                                const active = mode === 'single' && singleMethod === item.value;

                                return (
                                    <button
                                        key={item.value}
                                        type="button"
                                        onClick={() => {
                                            setMode('single');
                                            setSingleMethod(item.value);
                                            setLocalError('');
                                        }}
                                        className={cn(
                                            'flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors',
                                            active
                                                ? 'border-primary bg-primary/10 text-primary'
                                                : 'bg-background text-muted-foreground hover:bg-accent hover:text-foreground',
                                        )}
                                    >
                                        <Icon className="size-3.5 shrink-0" />
                                        <span>{item.label}</span>
                                    </button>
                                );
                            })}
                            <button
                                type="button"
                                onClick={() => {
                                    setMode('mixed');
                                    setLocalError('');
                                }}
                                className={cn(
                                    'flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors',
                                    mode === 'mixed'
                                        ? 'border-primary bg-primary/10 text-primary'
                                        : 'bg-background text-muted-foreground hover:bg-accent hover:text-foreground',
                                )}
                            >
                                <Split className="size-3.5 shrink-0" />
                                <span>Mixto</span>
                            </button>
                        </div>
                    </div>

                    {mode === 'single' ? (
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="quick-amount">Monto a cobrar (S/)</Label>
                                <Input
                                    id="quick-amount"
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={singleAmount}
                                    onChange={(event) => {
                                        setSingleAmount(event.target.value);
                                        setLocalError('');
                                    }}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="quick-reference">
                                    {singleMethod === 'cash' ? 'Referencia (opcional)' : 'Nro. operación (opcional)'}
                                </Label>
                                <Input
                                    id="quick-reference"
                                    value={singleReference}
                                    onChange={(event) => setSingleReference(event.target.value)}
                                    placeholder={singleMethod === 'yape' || singleMethod === 'plin' ? 'Ej. 482910' : ''}
                                />
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {mixedLines.map((line, index) => (
                                <div key={index} className="flex items-center gap-2">
                                    <Select
                                        value={line.method}
                                        onChange={(event) => updateLine(index, 'method', event.target.value)}
                                        className="w-36 shrink-0"
                                    >
                                        {methods.map((item) => (
                                            <option key={item.value} value={item.value}>
                                                {item.label}
                                            </option>
                                        ))}
                                    </Select>
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        placeholder="0.00"
                                        value={line.amount}
                                        onChange={(event) => updateLine(index, 'amount', event.target.value)}
                                        className="flex-1"
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => fillRemaining(index)}
                                        className="shrink-0 text-xs"
                                    >
                                        Resto
                                    </Button>
                                    {mixedLines.length > 2 && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => removeLine(index)}
                                            aria-label="Quitar método"
                                        >
                                            <Trash2 className="size-3.5" />
                                        </Button>
                                    )}
                                </div>
                            ))}

                            <div className="flex items-center justify-between pt-1 text-xs">
                                {mixedLines.length < 5 ? (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={addLine}
                                        className="h-7 px-2 text-xs"
                                    >
                                        <Plus className="size-3.5" />
                                        Agregar método
                                    </Button>
                                ) : (
                                    <span />
                                )}
                                <span
                                    className={cn(
                                        'font-medium',
                                        remainingCents < 0
                                            ? 'text-destructive'
                                            : remainingCents === 0
                                              ? 'text-emerald-600 dark:text-emerald-400'
                                              : 'text-muted-foreground',
                                    )}
                                >
                                    {remainingCents === 0
                                        ? 'Monto completo'
                                        : remainingCents > 0
                                          ? `Falta ${formatCurrency(remainingCents)}`
                                          : `Excede por ${formatCurrency(Math.abs(remainingCents))}`}
                                </span>
                            </div>
                        </div>
                    )}

                    {(localError || serverError) && (
                        <p className="text-xs text-destructive">{localError || serverError}</p>
                    )}

                    <DialogFooter className="gap-2">
                        <Button type="button" variant="ghost" onClick={onClose}>
                            Cancelar
                        </Button>
                        <Button type="submit" disabled={form.processing || activeTotalCents <= 0}>
                            <Banknote className="size-4" />
                            Confirmar cobro {activeTotalCents > 0 ? formatCurrency(activeTotalCents) : ''}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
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
                description="Cobra en un clic con Efectivo, Yape, Plin, Tarjeta o pago mixto. Los cobros en efectivo se suman a la caja abierta."
                actions={
                    <>
                        <Button variant="outline" asChild>
                            <Link href="/app/pos">
                                <ShoppingBag className="size-4" />
                                Punto de venta
                            </Link>
                        </Button>
                        {can_manage_cash && (
                            <Button variant="outline" asChild>
                                <Link href="/app/cash">
                                    <Wallet className="size-4" />
                                    Caja de efectivo
                                </Link>
                            </Button>
                        )}
                        <Button variant="outline" asChild>
                            <Link href="/app/members">
                                <ArrowRight className="size-4" />
                                Ver clientes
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

            {income_summary && (
                <div className="mt-4 rounded-xl border bg-card p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Ingresos consolidados del mes por método de pago
                        </p>
                        <span className="text-xs text-muted-foreground">
                            Hoy: <strong className="text-foreground">{formatCurrency(income_summary.today_total_cents)}</strong> ·
                            Mes: <strong className="text-foreground">{formatCurrency(income_summary.month_total_cents)}</strong>
                            {' '}(Membresías {formatCurrency(income_summary.month_memberships_cents)} + POS {formatCurrency(income_summary.month_pos_cents)})
                        </span>
                    </div>
                    <div className="mt-2.5 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
                        {income_summary.by_method.map((item) => {
                            const Icon = methodIcons[item.method] ?? Wallet;

                            return (
                                <div key={item.method} className="rounded-lg border bg-muted/25 px-3 py-2">
                                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                        <Icon className="size-3.5 text-primary" />
                                        <span>{item.label}</span>
                                    </div>
                                    <p className="mt-1 text-sm font-semibold">{formatCurrency(item.month_cents)}</p>
                                    <p className="text-[11px] text-muted-foreground">
                                        Hoy: {formatCurrency(item.today_cents)}
                                    </p>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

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

                                                    return (
                                                        <Button
                                                            variant={canPay ? 'default' : 'outline'}
                                                            size="icon"
                                                            disabled={!canPay}
                                                            onClick={() => canPay && setPayingInvoice(invoice)}
                                                            aria-label={`Cobrar ${invoice.number}`}
                                                            title={canPay ? 'Registrar cobro' : 'Sin saldo pendiente'}
                                                        >
                                                            <Banknote className="size-4" />
                                                        </Button>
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
