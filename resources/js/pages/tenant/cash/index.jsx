import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import {
    Banknote,
    CalendarClock,
    Coins,
    Lock,
    Plus,
    Receipt,
    TrendingDown,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { CashStatusBadge } from '@/components/billing-status-badge';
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

export default function CashIndex({ session, history, movement_types, can_manage_cash, can_close_cash }) {
    const [movementOpen, setMovementOpen] = useState(false);
    const [openOpen, setOpenOpen] = useState(false);
    const [closeOpen, setCloseOpen] = useState(false);

    const openForm = useForm({
        opening: '0.00',
        notes: '',
    });

    const movementForm = useForm({
        type: 'income',
        concept: '',
        amount: '',
    });

    const closeForm = useForm({
        counted: session ? (session.expected_cents / 100).toFixed(2) : '',
        notes: '',
    });

    const submitOpen = (event) => {
        event.preventDefault();
        openForm.transform((data) => ({
            opening_cents: Math.round(Number(data.opening || 0) * 100),
            notes: data.notes || null,
        }));
        openForm.post('/app/cash', {
            preserveScroll: true,
            onSuccess: () => {
                openForm.reset();
                setOpenOpen(false);
            },
        });
    };

    const submitMovement = (event) => {
        event.preventDefault();
        movementForm.transform((data) => ({
            type: data.type,
            concept: data.concept,
            amount_cents: Math.round(Number(data.amount || 0) * 100),
        }));
        movementForm.post('/app/cash/movements', {
            preserveScroll: true,
            onSuccess: () => {
                movementForm.reset();
                setMovementOpen(false);
            },
        });
    };

    const submitClose = (event) => {
        event.preventDefault();

        if (!session) {
            return;
        }

        closeForm.transform((data) => ({
            counted_cents: Math.round(Number(data.counted || 0) * 100),
            notes: data.notes || null,
        }));
        closeForm.post(`/app/cash/${session.id}/close`, {
            preserveScroll: true,
            onSuccess: () => {
                setCloseOpen(false);
                closeForm.reset();
            },
        });
    };

    const countedCents = Math.round(Number(closeForm.data.counted || 0) * 100);
    const previewDifference = session ? countedCents - session.expected_cents : 0;

    return (
        <TenantLayout>
            <Head title="Caja de efectivo" />

            <PageHeader
                icon={Wallet}
                eyebrow="Cobros y facturación"
                title="Caja de efectivo"
                description="Control del dinero fisico en recepción por turno: con cuanto efectivo empiezas, entradas y salidas, y arqueo al cerrar el turno."
                actions={
                    <>
                        <Button variant="outline" asChild>
                            <Link href="/app/invoices">
                                <Receipt className="size-4" />
                                Ver cobros
                            </Link>
                        </Button>
                        {session && can_manage_cash && (
                            <Button onClick={() => setMovementOpen(true)}>
                                <Plus className="size-4" />
                                Registrar entrada o gasto
                            </Button>
                        )}
                        {session && can_close_cash && (
                            <Button variant="outline" onClick={() => setCloseOpen(true)}>
                                <Lock className="size-4" />
                                Cerrar turno
                            </Button>
                        )}
                        {!session && can_manage_cash && (
                            <Button onClick={() => setOpenOpen(true)}>
                                <Banknote className="size-4" />
                                Iniciar turno de caja
                            </Button>
                        )}
                    </>
                }
            />

            {session ? (
                <>
                    <MetricStrip
                        className="mt-6"
                        items={[
                            {
                                icon: Banknote,
                                label: 'Apertura',
                                value: formatCurrency(session.opening_cents),
                                detail: `Abierta ${formatDateTime(session.opened_at)}`,
                            },
                            {
                                icon: TrendingUp,
                                label: 'Ingresos',
                                value: formatCurrency(session.income_cents),
                                detail: 'Cobros y entradas en efectivo',
                                tone: 'success',
                            },
                            {
                                icon: TrendingDown,
                                label: 'Gastos',
                                value: formatCurrency(session.expense_cents),
                                detail: 'Salidas de caja',
                                tone: 'warning',
                            },
                            {
                                icon: Coins,
                                label: 'Efectivo esperado',
                                value: formatCurrency(session.expected_cents),
                                detail: 'Apertura más movimientos',
                            },
                        ]}
                    />

                    <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                            <div>
                                <p className="text-sm font-semibold">Movimientos de la caja</p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    Sesión abierta por {session.opened_by || 'el sistema'}.
                                </p>
                            </div>
                            <CashStatusBadge status="open" />
                        </div>

                        {session.movements.length === 0 ? (
                            <div className="p-4">
                                <EmptyState
                                    icon={Wallet}
                                    title="Todavía no hay movimientos en esta caja"
                                    description="Registra la primera entrada o salida con el boton de la cabecera."
                                />
                            </div>
                        ) : (
                            <div className="overflow-x-auto px-4 py-3">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                            <th className="pb-3 pr-4 font-medium">Hora</th>
                                            <th className="pb-3 pr-4 font-medium">Tipo</th>
                                            <th className="pb-3 pr-4 font-medium">Concepto</th>
                                            <th className="pb-3 pr-4 font-medium">Método</th>
                                            <th className="pb-3 pr-4 font-medium">Importe</th>
                                            <th className="pb-3 font-medium">Usuario</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {session.movements.map((movement) => (
                                            <tr key={movement.id} className="border-b last:border-0">
                                                <td className="py-3 pr-4 text-muted-foreground">
                                                    {formatDateTime(movement.created_at)}
                                                </td>
                                                <td className="py-3 pr-4">
                                                    <Badge
                                                        variant={
                                                            movement.type === 'income' ? 'success' : 'destructive'
                                                        }
                                                    >
                                                        {movement.type_label}
                                                    </Badge>
                                                </td>
                                                <td className="py-3 pr-4">{movement.concept}</td>
                                                <td className="py-3 pr-4 text-muted-foreground">
                                                    {movement.method_label}
                                                </td>
                                                <td className="py-3 pr-4 font-medium">
                                                    {formatCurrency(movement.amount_cents)}
                                                </td>
                                                <td className="py-3 text-muted-foreground">
                                                    {movement.user_name || 'Sistema'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            ) : (
                <div className="mt-6 overflow-hidden rounded-xl border bg-card">
                    <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
                        <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                            <Wallet className="size-7" />
                        </div>
                        <h2 className="mt-4 text-lg font-semibold">La caja está cerrada</h2>
                        <p className="mt-1 max-w-lg text-sm text-muted-foreground">
                            Inicia un turno de caja indicando el dinero en efectivo con el que arrancas en recepción
                            (sencillo para vueltos). Todos los pagos en efectivo de membresías se sumaran
                            automaticamente.
                        </p>
                        {can_manage_cash ? (
                            <Button className="mt-5" onClick={() => setOpenOpen(true)}>
                                <Banknote className="size-4" />
                                Iniciar turno de caja
                            </Button>
                        ) : (
                            <p className="mt-3 text-sm text-muted-foreground">
                                Solo administradores, gerentes y recepción pueden iniciar un turno de caja.
                            </p>
                        )}
                    </div>
                </div>
            )}

            <HistorySection history={history} />

            <Dialog open={movementOpen} onOpenChange={setMovementOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Registrar entrada o gasto</DialogTitle>
                        <DialogDescription>
                            Anota efectivo extra que entra (por ejemplo venta de agua) o sale de caja (gastos menores).
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitMovement} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="type">Tipo</Label>
                            <Select
                                id="type"
                                value={movementForm.data.type}
                                onChange={(event) => movementForm.setData('type', event.target.value)}
                            >
                                {movement_types.map((type) => (
                                    <option key={type.value} value={type.value}>
                                        {type.label}
                                    </option>
                                ))}
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="concept">Concepto</Label>
                            <Input
                                id="concept"
                                value={movementForm.data.concept}
                                onChange={(event) => movementForm.setData('concept', event.target.value)}
                                placeholder="Compra de material"
                            />
                            {movementForm.errors.concept && (
                                <p className="text-xs text-destructive">{movementForm.errors.concept}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="movement-amount">Importe (S/)</Label>
                            <Input
                                id="movement-amount"
                                type="number"
                                min="0.01"
                                step="0.01"
                                value={movementForm.data.amount}
                                onChange={(event) => movementForm.setData('amount', event.target.value)}
                            />
                            {movementForm.errors.amount_cents && (
                                <p className="text-xs text-destructive">{movementForm.errors.amount_cents}</p>
                            )}
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setMovementOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={movementForm.processing}>
                                Registrar movimiento
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={openOpen} onOpenChange={setOpenOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Iniciar turno de caja</DialogTitle>
                        <DialogDescription>
                            Indica con cuanto efectivo fisico empiezas en recepción (por ejemplo S/ 50.00 para vueltos).
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitOpen} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="opening">Efectivo inicial (S/)</Label>
                            <Input
                                id="opening"
                                type="number"
                                min="0"
                                step="0.01"
                                value={openForm.data.opening}
                                onChange={(event) => openForm.setData('opening', event.target.value)}
                            />
                            {openForm.errors.opening_cents && (
                                <p className="text-xs text-destructive">{openForm.errors.opening_cents}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="open-notes">Notas</Label>
                            <Textarea
                                id="open-notes"
                                value={openForm.data.notes}
                                onChange={(event) => openForm.setData('notes', event.target.value)}
                                placeholder="Observaciones de apertura"
                            />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setOpenOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={openForm.processing}>
                                Abrir caja
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={closeOpen && Boolean(session)} onOpenChange={setCloseOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Cerrar turno y cuadrar caja</DialogTitle>
                        <DialogDescription>
                            Cuenta el efectivo fisico en caja y comparalo con el monto esperado del sistema.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitClose} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="counted">Efectivo contado (S/)</Label>
                            <Input
                                id="counted"
                                type="number"
                                min="0"
                                step="0.01"
                                value={closeForm.data.counted}
                                onChange={(event) => closeForm.setData('counted', event.target.value)}
                            />
                            {closeForm.errors.counted_cents && (
                                <p className="text-xs text-destructive">{closeForm.errors.counted_cents}</p>
                            )}
                        </div>

                        <div className="rounded-lg border bg-muted/30 p-3 text-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">Esperado</span>
                                <span className="font-medium">{formatCurrency(session?.expected_cents ?? 0)}</span>
                            </div>
                            <div className="mt-1 flex items-center justify-between">
                                <span className="text-muted-foreground">Diferencia</span>
                                <span
                                    className={
                                        previewDifference === 0
                                            ? 'font-medium'
                                            : 'font-medium text-destructive'
                                    }
                                >
                                    {formatCurrency(previewDifference)}
                                </span>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="close-notes">Notas</Label>
                            <Textarea
                                id="close-notes"
                                value={closeForm.data.notes}
                                onChange={(event) => closeForm.setData('notes', event.target.value)}
                                placeholder="Observaciones del cierre"
                            />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setCloseOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" variant="destructive" disabled={closeForm.processing}>
                                Confirmar cierre
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </TenantLayout>
    );
}

function HistorySection({ history }) {
    if (history.data.length === 0) {
        return null;
    }

    return (
        <div className="mt-4 overflow-hidden rounded-xl border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                <div>
                    <p className="flex items-center gap-2 text-sm font-semibold">
                        <CalendarClock className="size-4 text-primary" />
                        Cierres anteriores
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">Historial de cajas cerradas.</p>
                </div>
                <Badge variant="outline">{history.total} cierres</Badge>
            </div>
            <div className="overflow-x-auto px-4 py-3">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                            <th className="pb-3 pr-4 font-medium">Cierre</th>
                            <th className="pb-3 pr-4 font-medium">Apertura</th>
                            <th className="pb-3 pr-4 font-medium">Esperado</th>
                            <th className="pb-3 pr-4 font-medium">Contado</th>
                            <th className="pb-3 pr-4 font-medium">Diferencia</th>
                            <th className="pb-3 font-medium">Responsable</th>
                        </tr>
                    </thead>
                    <tbody>
                        {history.data.map((item) => (
                            <tr key={item.id} className="border-b last:border-0">
                                <td className="py-3 pr-4 text-muted-foreground">{formatDateTime(item.closed_at)}</td>
                                <td className="py-3 pr-4 text-muted-foreground">
                                    {formatCurrency(item.opening_cents)}
                                </td>
                                <td className="py-3 pr-4">{formatCurrency(item.expected_cents)}</td>
                                <td className="py-3 pr-4">{formatCurrency(item.counted_cents)}</td>
                                <td
                                    className={
                                        item.difference_cents === 0
                                            ? 'py-3 pr-4 text-muted-foreground'
                                            : 'py-3 pr-4 font-medium text-destructive'
                                    }
                                >
                                    {formatCurrency(item.difference_cents)}
                                </td>
                                <td className="py-3 text-muted-foreground">{item.closed_by || 'Sistema'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <Pagination links={history.links} />
            </div>
        </div>
    );
}
