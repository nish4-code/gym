import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import {
    Banknote,
    BarChart3,
    Plus,
    Receipt,
    ShoppingBag,
    Trash2,
    TrendingDown,
    TrendingUp,
    Users,
    Wallet,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { ConfirmDialog } from '@/components/confirm-dialog';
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
import { Textarea } from '@/components/ui/textarea';
import { formatCurrency, formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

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

export default function FinancesIndex({
    filters,
    periods,
    years,
    summary,
    by_category,
    staff_breakdown,
    annual_series,
    expenses,
    categories,
    methods,
    staff_users,
    today,
    can_manage,
}) {
    const [expenseOpen, setExpenseOpen] = useState(false);
    const [confirmDeleteExpense, setConfirmDeleteExpense] = useState(null);
    const [activeTab, setActiveTab] = useState(filters.view === 'year' ? 'annual' : 'expenses');
    const [hoveredMonth, setHoveredMonth] = useState(null);

    const form = useForm({
        category: 'staff',
        concept: '',
        amount: '',
        payment_method: 'cash',
        expense_date: today,
        staff_user_id: '',
        reference: '',
        notes: '',
    });

    const navigate = (overrides = {}) => {
        router.get(
            '/app/finances',
            {
                view: overrides.view ?? filters.view,
                period: overrides.period ?? filters.period,
                year: overrides.year ?? filters.year,
                category: overrides.category !== undefined ? overrides.category : filters.category || undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const openExpenseModal = (defaultCategory = 'staff') => {
        form.reset();
        form.clearErrors();
        form.setData({
            category: defaultCategory,
            concept: '',
            amount: '',
            payment_method: 'cash',
            expense_date: today,
            staff_user_id: '',
            reference: '',
            notes: '',
        });
        setExpenseOpen(true);
    };

    const submitExpense = (event) => {
        event.preventDefault();
        form.transform((data) => ({
            category: data.category,
            concept: data.concept,
            amount_cents: Math.round(Number(data.amount || 0) * 100),
            payment_method: data.payment_method,
            expense_date: data.expense_date,
            staff_user_id: data.category === 'staff' ? data.staff_user_id || null : null,
            reference: data.reference || null,
            notes: data.notes || null,
        }));
        form.post('/app/finances/expenses', {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                setExpenseOpen(false);
            },
        });
    };

    const deleteExpense = () => {
        if (!confirmDeleteExpense) {
            return;
        }

        router.delete(`/app/finances/expenses/${confirmDeleteExpense.id}`, {
            preserveScroll: true,
            onFinish: () => setConfirmDeleteExpense(null),
        });
    };

    const maxAnnualValue = Math.max(
        1,
        ...annual_series.map((item) => Math.max(item.income_cents, item.expenses_cents)),
    );

    return (
        <TenantLayout>
            <Head title="Ingresos y gastos" />

            <PageHeader
                icon={TrendingUp}
                eyebrow="Finanzas del gimnasio"
                title="Ingresos y gastos"
                description={`Balance consolidado de ${filters.label}: membresias, punto de venta, gasto en personal y gastos operativos.`}
                actions={
                    <>
                        <Button variant="outline" asChild>
                            <Link href="/app/invoices">
                                <Receipt className="size-4" />
                                Cobros
                            </Link>
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href="/app/pos">
                                <ShoppingBag className="size-4" />
                                POS
                            </Link>
                        </Button>
                        {can_manage && (
                            <>
                                <Button variant="outline" onClick={() => openExpenseModal('staff')}>
                                    <Users className="size-4" />
                                    Pago a personal
                                </Button>
                                <Button onClick={() => openExpenseModal('other')}>
                                    <Plus className="size-4" />
                                    Registrar gasto
                                </Button>
                            </>
                        )}
                    </>
                }
            />

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg border bg-muted/40 p-0.5 text-xs">
                        <button
                            type="button"
                            onClick={() => navigate({ view: 'month' })}
                            className={cn(
                                'rounded-md px-3 py-1.5 font-medium transition-colors',
                                filters.view === 'month'
                                    ? 'bg-background text-foreground shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            Vista mensual
                        </button>
                        <button
                            type="button"
                            onClick={() => navigate({ view: 'year' })}
                            className={cn(
                                'rounded-md px-3 py-1.5 font-medium transition-colors',
                                filters.view === 'year'
                                    ? 'bg-background text-foreground shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            Vista anual ({filters.year})
                        </button>
                    </div>

                    {filters.view === 'month' ? (
                        <Select
                            value={filters.period}
                            onChange={(event) => navigate({ period: event.target.value })}
                            className="w-48"
                        >
                            {periods.map((item) => (
                                <option key={item.value} value={item.value}>
                                    {item.label}
                                </option>
                            ))}
                        </Select>
                    ) : (
                        <Select
                            value={String(filters.year)}
                            onChange={(event) => navigate({ year: Number(event.target.value) })}
                            className="w-32"
                        >
                            {years.map((yearOption) => (
                                <option key={yearOption} value={yearOption}>
                                    Año {yearOption}
                                </option>
                            ))}
                        </Select>
                    )}
                </div>

                <Select
                    value={filters.category}
                    onChange={(event) => navigate({ category: event.target.value })}
                    className="w-full sm:w-56"
                >
                    <option value="">Todas las categorias de gasto</option>
                    {categories.map((cat) => (
                        <option key={cat.value} value={cat.value}>
                            {cat.label}
                        </option>
                    ))}
                </Select>
            </div>

            <MetricStrip
                className="mt-4"
                items={[
                    {
                        icon: TrendingUp,
                        label: `Ingresos (${filters.label})`,
                        value: formatCurrency(summary.income_cents),
                        detail: `Membresias ${formatCurrency(summary.memberships_income_cents)} · POS ${formatCurrency(summary.pos_income_cents)}`,
                        tone: 'success',
                    },
                    {
                        icon: TrendingDown,
                        label: 'Gastos totales',
                        value: formatCurrency(summary.expenses_cents),
                        detail: `Operativos ${formatCurrency(summary.other_expenses_cents)}`,
                        tone: 'warning',
                    },
                    {
                        icon: Users,
                        label: 'Gasto en personal',
                        value: formatCurrency(summary.staff_expenses_cents),
                        detail: 'Sueldos, bonos y pagos al equipo',
                    },
                    {
                        icon: Wallet,
                        label: 'Balance neto',
                        value: formatCurrency(summary.net_cents),
                        detail: 'Utilidad (Ingresos - Gastos)',
                        tone: summary.net_cents >= 0 ? 'primary' : 'danger',
                    },
                ]}
            />

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                <div className="inline-flex flex-wrap gap-1 rounded-lg border bg-card p-1 text-xs">
                    {[
                        { id: 'expenses', label: `Gastos (${expenses.total})` },
                        { id: 'breakdown', label: 'Personal y categorías' },
                        { id: 'annual', label: `Resumen anual ${filters.year}` },
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={cn(
                                'rounded-md px-3 py-1.5 font-medium transition-colors',
                                activeTab === tab.id
                                    ? 'bg-primary text-primary-foreground'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {activeTab === 'annual' && (
                <div className="mt-4 space-y-4">
                    {(() => {
                        const activeMonth =
                            hoveredMonth !== null
                                ? annual_series[hoveredMonth]
                                : [...annual_series].reverse().find((r) => r.income_cents > 0 || r.expenses_cents > 0) ??
                                  annual_series[annual_series.length - 1];
                        const annualTotalIncome = annual_series.reduce((sum, r) => sum + r.income_cents, 0);
                        const annualTotalExpenses = annual_series.reduce((sum, r) => sum + r.expenses_cents, 0);
                        const annualTotalStaff = annual_series.reduce((sum, r) => sum + r.staff_expenses_cents, 0);
                        const annualTotalNet = annualTotalIncome - annualTotalExpenses;
                        const maxAbsNet = Math.max(
                            100,
                            ...annual_series.map((r) => Math.abs(r.net_cents)),
                        );

                        return (
                            <>
                                <div className="overflow-hidden rounded-xl border bg-card p-5">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <p className="flex items-center gap-2 text-sm font-semibold">
                                                <BarChart3 className="size-4 text-primary" />
                                                Ingresos vs gastos {filters.year}
                                            </p>
                                            <p className="mt-0.5 text-xs text-muted-foreground">
                                                Pasa el cursor sobre un mes para ver el detalle o haz clic para ver sus gastos.
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-3 text-xs">
                                            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                                <span className="size-2.5 rounded-xs bg-emerald-500" />
                                                Ingresos
                                            </span>
                                            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                                <span className="size-2.5 rounded-xs bg-rose-400" />
                                                Gastos
                                            </span>
                                            <Badge variant="outline">
                                                Anual: {formatCurrency(annualTotalNet)}
                                            </Badge>
                                        </div>
                                    </div>

                                    {activeMonth && (
                                        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-lg bg-muted/40 px-3.5 py-2.5 text-xs">
                                            <span className="font-semibold text-foreground">
                                                {activeMonth.label} {filters.year}
                                            </span>
                                            <span className="text-emerald-700 dark:text-emerald-400">
                                                Ingresos: <strong>{formatCurrency(activeMonth.income_cents)}</strong>
                                            </span>
                                            <span className="text-rose-700 dark:text-rose-400">
                                                Gastos: <strong>{formatCurrency(activeMonth.expenses_cents)}</strong>
                                            </span>
                                            <span className="text-muted-foreground">
                                                Personal: <strong className="text-foreground">{formatCurrency(activeMonth.staff_expenses_cents)}</strong>
                                            </span>
                                            <span className="text-muted-foreground">
                                                Neto:{' '}
                                                <strong
                                                    className={cn(
                                                        activeMonth.net_cents >= 0
                                                            ? 'text-foreground'
                                                            : 'text-destructive',
                                                    )}
                                                >
                                                    {formatCurrency(activeMonth.net_cents)}
                                                </strong>
                                            </span>
                                        </div>
                                    )}

                                    <div className="mt-5 grid grid-cols-12 items-end gap-1.5 pt-2 sm:gap-2.5">
                                        {annual_series.map((row, index) => {
                                            const incomePct =
                                                row.income_cents > 0
                                                    ? Math.max(5, Math.round((row.income_cents / maxAnnualValue) * 100))
                                                    : 2;
                                            const expensePct =
                                                row.expenses_cents > 0
                                                    ? Math.max(5, Math.round((row.expenses_cents / maxAnnualValue) * 100))
                                                    : 0;
                                            const isHovered = hoveredMonth === index;

                                            return (
                                                <button
                                                    key={row.period}
                                                    type="button"
                                                    onMouseEnter={() => setHoveredMonth(index)}
                                                    onMouseLeave={() => setHoveredMonth(null)}
                                                    onClick={() => {
                                                        setActiveTab('expenses');
                                                        navigate({ view: 'month', period: row.period });
                                                    }}
                                                    className={cn(
                                                        'flex h-52 flex-col items-center justify-end rounded-lg px-0.5 pt-2 transition-colors',
                                                        isHovered ? 'bg-muted/60' : 'hover:bg-muted/35',
                                                    )}
                                                    title={`${row.label}: Ingresos ${formatCurrency(row.income_cents)} · Gastos ${formatCurrency(row.expenses_cents)}`}
                                                >
                                                    <div className="flex h-40 w-full items-end justify-center gap-1">
                                                        <div
                                                            style={{ height: `${incomePct}%` }}
                                                            className={cn(
                                                                'w-2.5 rounded-t-sm transition-all sm:w-3.5',
                                                                row.income_cents > 0 ? 'bg-emerald-500' : 'bg-muted',
                                                            )}
                                                        />
                                                        <div
                                                            style={{ height: `${expensePct}%` }}
                                                            className="w-2.5 rounded-t-sm bg-rose-400 transition-all sm:w-3.5"
                                                        />
                                                    </div>
                                                    <span className="mt-2 text-[11px] font-medium text-muted-foreground">
                                                        {row.label}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="overflow-hidden rounded-xl border bg-card p-5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <p className="text-sm font-semibold">Utilidad neta mensual ({filters.year})</p>
                                            <p className="mt-0.5 text-xs text-muted-foreground">
                                                Ingresos totales {formatCurrency(annualTotalIncome)} · Gastos{' '}
                                                {formatCurrency(annualTotalExpenses)} (Personal{' '}
                                                {formatCurrency(annualTotalStaff)})
                                            </p>
                                        </div>
                                        <span
                                            className={cn(
                                                'text-sm font-bold',
                                                annualTotalNet >= 0
                                                    ? 'text-emerald-600 dark:text-emerald-400'
                                                    : 'text-destructive',
                                            )}
                                        >
                                            Neto {formatCurrency(annualTotalNet)}
                                        </span>
                                    </div>

                                    <div className="mt-5 grid grid-cols-12 gap-1.5 sm:gap-2.5">
                                        {annual_series.map((row) => {
                                            const pct = Math.min(
                                                100,
                                                Math.max(row.net_cents !== 0 ? 10 : 0, Math.round((Math.abs(row.net_cents) / maxAbsNet) * 100)),
                                            );
                                            const positive = row.net_cents >= 0;

                                            return (
                                                <div
                                                    key={row.period}
                                                    className="flex flex-col items-center"
                                                    title={`${row.label}: Neto ${formatCurrency(row.net_cents)}`}
                                                >
                                                    <div className="flex h-20 w-full items-end justify-center border-b border-border pb-0.5">
                                                        {positive && row.net_cents > 0 && (
                                                            <div
                                                                style={{ height: `${pct}%` }}
                                                                className="w-3 rounded-t-sm bg-emerald-500 sm:w-5"
                                                            />
                                                        )}
                                                    </div>
                                                    <div className="flex h-20 w-full items-start justify-center pt-0.5">
                                                        {!positive && (
                                                            <div
                                                                style={{ height: `${pct}%` }}
                                                                className="w-3 rounded-b-sm bg-rose-400 sm:w-5"
                                                            />
                                                        )}
                                                    </div>
                                                    <span className="mt-1.5 text-[11px] font-medium text-muted-foreground">
                                                        {row.label}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </>
                        );
                    })()}
                </div>
            )}

            {activeTab === 'breakdown' && (
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="border-b px-4 py-3">
                            <p className="flex items-center gap-2 text-sm font-semibold">
                                <Users className="size-4 text-primary" />
                                Gasto en personal ({filters.label})
                            </p>
                        </div>
                        <div className="p-4">
                            {staff_breakdown.length === 0 ? (
                                <p className="text-xs text-muted-foreground">
                                    Sin pagos de personal registrados en este periodo.
                                </p>
                            ) : (
                                <div className="space-y-2.5">
                                    {staff_breakdown.map((item, index) => (
                                        <div
                                            key={item.staff_id ?? index}
                                            className="flex items-center justify-between gap-2 rounded-lg border bg-muted/25 px-3 py-2 text-sm"
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate font-medium">{item.staff_name}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    {item.staff_role ? `${item.staff_role} · ` : ''}
                                                    {item.count} {item.count === 1 ? 'pago' : 'pagos'}
                                                </p>
                                            </div>
                                            <span className="font-semibold">{formatCurrency(item.total_cents)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="border-b px-4 py-3">
                            <p className="flex items-center gap-2 text-sm font-semibold">
                                <Banknote className="size-4 text-primary" />
                                Gastos por categoria
                            </p>
                        </div>
                        <div className="divide-y px-4 py-2">
                            {by_category.map((item) => (
                                <div key={item.category} className="flex items-center justify-between py-2 text-sm">
                                    <span className="text-muted-foreground">{item.label}</span>
                                    <span className="font-medium">{formatCurrency(item.total_cents)}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'expenses' && (
                <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div>
                        <p className="text-sm font-semibold">Detalle de gastos ({filters.label})</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {expenses.total} {expenses.total === 1 ? 'gasto registrado' : 'gastos registrados'}.
                        </p>
                    </div>
                    <Badge variant="outline">{expenses.data.length} en esta pagina</Badge>
                </div>

                {expenses.data.length === 0 ? (
                    <div className="p-4">
                        <EmptyState
                            icon={TrendingDown}
                            title="Sin gastos registrados en este periodo"
                            description="Usa los botones superiores para registrar pagos al personal o gastos operativos."
                        />
                    </div>
                ) : (
                    <div className="overflow-x-auto px-4 py-3">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <th className="pb-3 pr-4 font-medium">Fecha</th>
                                    <th className="pb-3 pr-4 font-medium">Categoria</th>
                                    <th className="pb-3 pr-4 font-medium">Concepto</th>
                                    <th className="pb-3 pr-4 font-medium">Personal</th>
                                    <th className="pb-3 pr-4 font-medium">Metodo</th>
                                    <th className="pb-3 pr-4 font-medium">Importe</th>
                                    <th className="pb-3 text-right font-medium">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {expenses.data.map((expense) => (
                                    <tr key={expense.id} className="border-b last:border-0">
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {formatDate(expense.expense_date)}
                                        </td>
                                        <td className="py-3 pr-4">
                                            <Badge variant={expense.category === 'staff' ? 'default' : 'outline'}>
                                                {expense.category_label}
                                            </Badge>
                                        </td>
                                        <td className="py-3 pr-4">
                                            <p className="font-medium">{expense.concept}</p>
                                            {expense.reference && (
                                                <p className="text-xs text-muted-foreground">
                                                    Ref: {expense.reference}
                                                </p>
                                            )}
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {expense.staff_name || '-'}
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {expense.payment_method_label}
                                        </td>
                                        <td className="py-3 pr-4 font-semibold">
                                            {formatCurrency(expense.amount_cents)}
                                        </td>
                                        <td className="py-3 text-right">
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                disabled={!can_manage}
                                                onClick={() => setConfirmDeleteExpense(expense)}
                                                aria-label={
                                                    can_manage ? `Eliminar ${expense.concept}` : 'Sin permiso para eliminar'
                                                }
                                                title={can_manage ? 'Eliminar gasto' : 'Sin permiso para eliminar'}
                                            >
                                                <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="px-4 pb-3">
                    <Pagination links={expenses.links} />
                </div>
            </div>
            )}

            <Dialog open={expenseOpen} onOpenChange={setExpenseOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>
                            {form.data.category === 'staff' ? 'Registrar gasto en personal' : 'Registrar gasto'}
                        </DialogTitle>
                        <DialogDescription>
                            Los gastos en efectivo se descuentan automaticamente de la caja abierta.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitExpense} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="exp-cat">Categoria *</Label>
                                <Select
                                    id="exp-cat"
                                    value={form.data.category}
                                    onChange={(event) => form.setData('category', event.target.value)}
                                >
                                    {categories.map((cat) => (
                                        <option key={cat.value} value={cat.value}>
                                            {cat.label}
                                        </option>
                                    ))}
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="exp-date">Fecha *</Label>
                                <Input
                                    id="exp-date"
                                    type="date"
                                    value={form.data.expense_date}
                                    onChange={(event) => form.setData('expense_date', event.target.value)}
                                />
                            </div>
                        </div>

                        {form.data.category === 'staff' && (
                            <div className="space-y-1.5">
                                <Label htmlFor="exp-staff">Integrante del equipo (opcional)</Label>
                                <Select
                                    id="exp-staff"
                                    value={form.data.staff_user_id}
                                    onChange={(event) => form.setData('staff_user_id', event.target.value)}
                                >
                                    <option value="">Pago general de personal</option>
                                    {staff_users.map((staff) => (
                                        <option key={staff.id} value={staff.id}>
                                            {staff.name} ({staff.role_label})
                                        </option>
                                    ))}
                                </Select>
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <Label htmlFor="exp-concept">Concepto *</Label>
                            <Input
                                id="exp-concept"
                                value={form.data.concept}
                                onChange={(event) => form.setData('concept', event.target.value)}
                                placeholder={
                                    form.data.category === 'staff'
                                        ? 'Sueldo quincena / Pago entrenador'
                                        : 'Recibo de luz / Alquiler local'
                                }
                            />
                            {form.errors.concept && <p className="text-xs text-destructive">{form.errors.concept}</p>}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="exp-amount">Importe (S/) *</Label>
                                <Input
                                    id="exp-amount"
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={form.data.amount}
                                    onChange={(event) => form.setData('amount', event.target.value)}
                                    placeholder="500.00"
                                />
                                {form.errors.amount_cents && (
                                    <p className="text-xs text-destructive">{form.errors.amount_cents}</p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="exp-method">Metodo de pago *</Label>
                                <Select
                                    id="exp-method"
                                    value={form.data.payment_method}
                                    onChange={(event) => form.setData('payment_method', event.target.value)}
                                >
                                    {methods.map((item) => (
                                        <option key={item.value} value={item.value}>
                                            {item.label}
                                        </option>
                                    ))}
                                </Select>
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="exp-ref">Referencia (opcional)</Label>
                                <Input
                                    id="exp-ref"
                                    value={form.data.reference}
                                    onChange={(event) => form.setData('reference', event.target.value)}
                                    placeholder="Nro. operacion o recibo"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="exp-notes">Notas (opcional)</Label>
                                <Textarea
                                    id="exp-notes"
                                    rows={1}
                                    value={form.data.notes}
                                    onChange={(event) => form.setData('notes', event.target.value)}
                                    placeholder="Detalle adicional"
                                />
                            </div>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setExpenseOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                Guardar gasto
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
            <ConfirmDialog
                open={Boolean(confirmDeleteExpense)}
                onOpenChange={(open) => !open && setConfirmDeleteExpense(null)}
                title="Eliminar gasto"
                description={
                    confirmDeleteExpense
                        ? `Se eliminara "${confirmDeleteExpense.concept}" por ${formatCurrency(confirmDeleteExpense.amount_cents)}. Deseas continuar?`
                        : ''
                }
                confirmLabel="Si, eliminar gasto"
                onConfirm={deleteExpense}
            />
        </TenantLayout>
    );
}
