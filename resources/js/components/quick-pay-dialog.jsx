import { useEffect, useState } from 'react';
import { useForm } from '@inertiajs/react';
import {
    Banknote,
    CheckCircle2,
    CreditCard,
    Landmark,
    Plus,
    Receipt,
    Smartphone,
    Split,
    Trash2,
    Wallet,
} from 'lucide-react';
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
import { buildInvoiceReceipt } from '@/components/receipt-actions';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';

const methodIcons = {
    cash: Banknote,
    yape: Smartphone,
    plin: Smartphone,
    card: CreditCard,
    transfer: Landmark,
    other: Wallet,
};

export function QuickPayDialog({ invoice, methods, onClose, onOpenReceipt }) {
    const [mode, setMode] = useState('single');
    const [singleMethod, setSingleMethod] = useState('cash');
    const [singleAmount, setSingleAmount] = useState('');
    const [singleReference, setSingleReference] = useState('');
    const [mixedLines, setMixedLines] = useState([
        { method: 'cash', amount: '', reference: '' },
        { method: 'yape', amount: '', reference: '' },
    ]);
    const [localError, setLocalError] = useState('');
    const [confirmStep, setConfirmStep] = useState(false);
    const [completedReceipt, setCompletedReceipt] = useState(null);

    const form = useForm({});

    useEffect(() => {
        if (!invoice) {
            setCompletedReceipt(null);
            setConfirmStep(false);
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
        setConfirmStep(false);
        setCompletedReceipt(null);
        form.clearErrors();
    }, [invoice?.id]);

    if (!invoice && !completedReceipt) {
        return null;
    }

    const activeInvoice = invoice;
    const methodLabelOf = (value) => methods.find((item) => item.value === value)?.label ?? value;
    const primaryMethods = methods.filter((item) => item.value !== 'other');
    const singleCents = Math.round(Number(singleAmount || 0) * 100);
    const mixedTotalCents = mixedLines.reduce((sum, line) => sum + Math.round(Number(line.amount || 0) * 100), 0);
    const activeTotalCents = mode === 'mixed' ? mixedTotalCents : singleCents;
    const remainingCents = (activeInvoice?.balance_cents ?? 0) - mixedTotalCents;
    const afterBalanceCents = Math.max(0, (activeInvoice?.balance_cents ?? 0) - activeTotalCents);

    const updateLine = (index, field, value) => {
        setLocalError('');
        setConfirmStep(false);
        setMixedLines((current) =>
            current.map((line, itemIndex) => (itemIndex === index ? { ...line, [field]: value } : line)),
        );
    };

    const fillRemaining = (index) => {
        const othersCents = mixedLines.reduce(
            (sum, line, itemIndex) => (itemIndex === index ? sum : sum + Math.round(Number(line.amount || 0) * 100)),
            0,
        );
        const rest = Math.max(0, (activeInvoice?.balance_cents ?? 0) - othersCents);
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

    const validateBeforeConfirm = () => {
        setLocalError('');

        if (mode === 'single') {
            if (singleCents <= 0) {
                setLocalError('Ingresa un monto mayor a 0.');
                return false;
            }

            if (singleCents > activeInvoice.balance_cents) {
                setLocalError('El monto supera el saldo pendiente.');
                return false;
            }

            return true;
        }

        const validLines = mixedLines
            .map((line) => ({
                method: line.method,
                amount_cents: Math.round(Number(line.amount || 0) * 100),
                reference: line.reference.trim() || null,
            }))
            .filter((line) => line.amount_cents > 0);

        if (validLines.length < 2) {
            setLocalError('En pago mixto ingresa montos en al menos 2 metodos.');
            return false;
        }

        const total = validLines.reduce((sum, line) => sum + line.amount_cents, 0);

        if (total > activeInvoice.balance_cents) {
            setLocalError('La suma de los pagos supera el saldo pendiente.');
            return false;
        }

        return true;
    };

    const handleContinue = (event) => {
        event.preventDefault();

        if (!validateBeforeConfirm()) {
            return;
        }

        if (!confirmStep) {
            setConfirmStep(true);
            return;
        }

        let paidParts = [];

        if (mode === 'single') {
            paidParts = [{ method_label: methodLabelOf(singleMethod), amount_cents: singleCents }];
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

            paidParts = validLines.map((line) => ({
                method_label: methodLabelOf(line.method),
                amount_cents: line.amount_cents,
            }));

            form.transform(() => ({
                payments: validLines,
            }));
        }

        const updatedInvoiceSnapshot = {
            ...activeInvoice,
            paid_cents: (activeInvoice.paid_cents ?? 0) + activeTotalCents,
            balance_cents: afterBalanceCents,
            status_label: afterBalanceCents === 0 ? 'Pagado' : activeInvoice.status_label,
        };

        const existingPayments = activeInvoice.payments_summary ?? [];
        const receiptPreview = buildInvoiceReceipt(updatedInvoiceSnapshot, [...existingPayments, ...paidParts]);

        form.post(`/app/invoices/${activeInvoice.id}/payments`, {
            preserveScroll: true,
            onSuccess: () => {
                setConfirmStep(false);
                setCompletedReceipt(receiptPreview);
            },
        });
    };

    const serverError = form.errors.amount_cents || form.errors.payments || form.errors.method;

    return (
        <Dialog
            open={Boolean(activeInvoice || completedReceipt)}
            onOpenChange={(open) => {
                if (!open) {
                    setCompletedReceipt(null);
                    setConfirmStep(false);
                    onClose();
                }
            }}
        >
            <DialogContent className="sm:max-w-lg">
                {completedReceipt ? (
                    <div className="space-y-4 py-2 text-center">
                        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="size-8" />
                        </div>
                        <div>
                            <DialogTitle className="text-center">Cobro registrado correctamente</DialogTitle>
                            <DialogDescription className="mt-1 text-center">
                                {completedReceipt.number} · {completedReceipt.customerName}
                            </DialogDescription>
                        </div>
                        <div className="rounded-xl border bg-muted/30 p-3.5 text-sm">
                            <p className="text-xs text-muted-foreground">Total del recibo</p>
                            <p className="mt-0.5 text-2xl font-bold">{formatCurrency(completedReceipt.total_cents)}</p>
                            {completedReceipt.balance_cents > 0 ? (
                                <p className="mt-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                                    Saldo restante: {formatCurrency(completedReceipt.balance_cents)}
                                </p>
                            ) : (
                                <p className="mt-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                    Recibo pagado por completo
                                </p>
                            )}
                        </div>
                        <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-center">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    setCompletedReceipt(null);
                                    onClose();
                                }}
                            >
                                Listo
                            </Button>
                            {onOpenReceipt && (
                                <Button
                                    type="button"
                                    onClick={() => {
                                        const next = completedReceipt;
                                        setCompletedReceipt(null);
                                        onClose();
                                        onOpenReceipt(next);
                                    }}
                                >
                                    <Receipt className="size-4" />
                                    Ver boleta y enviar por WhatsApp
                                </Button>
                            )}
                        </DialogFooter>
                    </div>
                ) : (
                    <>
                        <DialogHeader>
                            <DialogTitle>Cobrar a {activeInvoice.member?.full_name}</DialogTitle>
                            <DialogDescription>
                                {activeInvoice.concept} · Recibo {activeInvoice.number}
                            </DialogDescription>
                        </DialogHeader>

                        <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-4 py-3">
                            <div>
                                <p className="text-xs text-muted-foreground">Saldo pendiente</p>
                                <p className="text-2xl font-bold tracking-tight">
                                    {formatCurrency(activeInvoice.balance_cents)}
                                </p>
                            </div>
                            <Badge variant="outline">Total {formatCurrency(activeInvoice.amount_cents)}</Badge>
                        </div>

                        <form onSubmit={handleContinue} className="space-y-4">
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
                                                    setConfirmStep(false);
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
                                            setConfirmStep(false);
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
                                                setConfirmStep(false);
                                            }}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="quick-reference">
                                            {singleMethod === 'cash'
                                                ? 'Referencia (opcional)'
                                                : 'Nro. operacion (opcional)'}
                                        </Label>
                                        <Input
                                            id="quick-reference"
                                            value={singleReference}
                                            onChange={(event) => setSingleReference(event.target.value)}
                                            placeholder={
                                                singleMethod === 'yape' || singleMethod === 'plin' ? 'Ej. 482910' : ''
                                            }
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
                                                    aria-label="Quitar metodo"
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
                                                Agregar metodo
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

                            {confirmStep && (
                                <div className="rounded-xl border border-primary/40 bg-primary/10 p-3.5 text-sm">
                                    <p className="font-semibold text-foreground">Confirmar registro de cobro</p>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Se registrara un cobro de{' '}
                                        <strong className="text-foreground">{formatCurrency(activeTotalCents)}</strong>{' '}
                                        {mode === 'single' ? `por ${methodLabelOf(singleMethod)}` : 'en pago mixto'} para{' '}
                                        <strong className="text-foreground">{activeInvoice.member?.full_name}</strong>.{' '}
                                        {afterBalanceCents === 0
                                            ? 'El recibo quedara pagado por completo.'
                                            : `Quedara un saldo pendiente de ${formatCurrency(afterBalanceCents)}.`}
                                    </p>
                                </div>
                            )}

                            {(localError || serverError) && (
                                <p className="text-xs text-destructive">{localError || serverError}</p>
                            )}

                            <DialogFooter className="gap-2">
                                {confirmStep ? (
                                    <Button type="button" variant="outline" onClick={() => setConfirmStep(false)}>
                                        Volver a editar
                                    </Button>
                                ) : (
                                    <Button type="button" variant="ghost" onClick={onClose}>
                                        Cancelar
                                    </Button>
                                )}
                                <Button type="submit" disabled={form.processing || activeTotalCents <= 0}>
                                    <Banknote className="size-4" />
                                    {confirmStep
                                        ? `Si, confirmar ${formatCurrency(activeTotalCents)}`
                                        : `Continuar ${activeTotalCents > 0 ? formatCurrency(activeTotalCents) : ''}`}
                                </Button>
                            </DialogFooter>
                        </form>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
