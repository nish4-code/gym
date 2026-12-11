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
                <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                        <div>
                            <p className="flex items-center gap-2 text-sm font-semibold">
                                <BarChart3 className="size-4 text-primary" />
                                Resumen anual {filters.year} (mes a mes)
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Comparativa de ingresos, gastos, personal y utilidad neta de enero a diciembre.
                            </p>
                        </div>
                        <Badge variant="outline">12 meses</Badge>
                    </div>
                    <div className="overflow-x-auto px-4 py-3">
                        <table className="w-full text-xs sm:text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <th className="pb-2.5 pr-3 font-medium">Mes</th>
                                    <th className="pb-2.5 pr-3 font-medium">Ingresos</th>
                                    <th className="pb-2.5 pr-3 font-medium">Gastos</th>
                                    <th className="pb-2.5 pr-3 font-medium">Personal</th>
                                    <th className="pb-2.5 pr-3 font-medium">Neto</th>
                                    <th className="hidden pb-2.5 font-medium md:table-cell">Comparativa</th>
                                </tr>
                            </thead>
                            <tbody>
                                {annual_series.map((row) => {
                                    const incomePct = Math.round((row.income_cents / maxAnnualValue) * 100);
                                    const expensePct = Math.round((row.expenses_cents / maxAnnualValue) * 100);

                                    return (
                                        <tr key={row.period} className="border-b last:border-0">
                                            <td className="py-2 pr-3 font-medium">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setActiveTab('expenses');
                                                        navigate({ view: 'month', period: row.period });
                                                    }}
                                                    className="hover:text-primary hover:underline"
                                                >
                                                    {row.label}
                                                </button>
                                            </td>
                                            <td className="py-2 pr-3 font-medium text-emerald-600 dark:text-emerald-400">
                                                {formatCurrency(row.income_cents)}
                                            </td>
                                            <td className="py-2 pr-3 text-amber-700 dark:text-amber-300">
                                                {formatCurrency(row.expenses_cents)}
                                            </td>
                                            <td className="py-2 pr-3 text-muted-foreground">
                                                {formatCurrency(row.staff_expenses_cents)}
                                            </td>
                                            <td
                                                className={cn(
                                                    'py-2 pr-3 font-semibold',
                                                    row.net_cents >= 0 ? 'text-foreground' : 'text-destructive',
                                                )}
                                            >
                                                {formatCurrency(row.net_cents)}
                                            </td>
                                            <td className="hidden w-40 py-2 md:table-cell">
                                                <div className="space-y-1">
                                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                                        <div
                                                            className="h-full rounded-full bg-emerald-500"
                                                            style={{ width: `${incomePct}%` }}
                                                        />
                                                    </div>
                                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                                        <div
                                                            className="h-full rounded-full bg-amber-500"
                                                            style={{ width: `${expensePct}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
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
