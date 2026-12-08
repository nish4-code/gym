import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import {
    ArrowLeft,
    Banknote,
    BellRing,
    CreditCard,
    FileText,
    Receipt,
    Trash2,
    User,
    Wallet,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { InvoiceStatusBadge } from '@/components/billing-status-badge';
import { EmptyState } from '@/components/empty-state';
import { MetricStrip } from '@/components/metric-strip';
import { PageHeader } from '@/components/page-header';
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
import { formatCurrency, formatDate, formatDateTime } from '@/lib/format';

export default function InvoiceShow({ invoice, payments, methods, can_manage, can_cancel }) {
    const [cancelConfirm, setCancelConfirm] = useState(false);
    const [paymentOpen, setPaymentOpen] = useState(false);

    const form = useForm({
        amount: invoice.balance_cents > 0 ? (invoice.balance_cents / 100).toFixed(2) : '',
        method: methods[0]?.value ?? 'cash',
        reference: '',
        notes: '',
    });

    const submitPayment = (event) => {
        event.preventDefault();

        form.transform((data) => ({
            amount_cents: Math.round(Number(data.amount || 0) * 100),
            method: data.method,
            reference: data.reference || null,
            notes: data.notes || null,
        }));

        form.post(`/app/invoices/${invoice.id}/payments`, {
            preserveScroll: true,
            onSuccess: (page) => {
                const balance = page?.props?.invoice?.balance_cents ?? 0;

                form.setData({
                    amount: balance > 0 ? (balance / 100).toFixed(2) : '',
                    method: methods[0]?.value ?? 'cash',
                    reference: '',
                    notes: '',
                });
                setPaymentOpen(false);
            },
        });
    };

    const sendReminder = () => {
        router.post(`/app/invoices/${invoice.id}/reminder`, { preserveScroll: true });
    };

    const cancelInvoice = () => {
        router.delete(`/app/invoices/${invoice.id}`, {
            preserveScroll: true,
            onFinish: () => setCancelConfirm(false),
        });
    };

    return (
        <TenantLayout>
            <Head title={`Recibo ${invoice.number}`} />

            <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2">
                <Link href="/app/invoices">
                    <ArrowLeft className="size-4" />
                    Volver a recibos
                </Link>
            </Button>

            <PageHeader
                icon={Receipt}
                eyebrow="Recibo"
                title={invoice.number}
                description={`${invoice.concept} - ${invoice.member.full_name}`}
                meta={<InvoiceStatusBadge status={invoice.status} label={invoice.status_label} />}
                actions={
                    <>
                        {can_manage && invoice.is_payable && (
                            <Button variant="outline" onClick={sendReminder}>
                                <BellRing className="size-4" />
                                Enviar recordatorio
                            </Button>
                        )}
                        {can_manage && invoice.is_payable && (
                            <Button onClick={() => setPaymentOpen(true)}>
                                <CreditCard className="size-4" />
                                Registrar cobro
                            </Button>
                        )}
                        {can_cancel &&
                            invoice.is_payable &&
                            (cancelConfirm ? (
                                <>
                                    <Button variant="destructive" onClick={cancelInvoice}>
                                        Confirmar anulacion
                                    </Button>
                                    <Button variant="ghost" onClick={() => setCancelConfirm(false)}>
                                        Cancelar
                                    </Button>
                                </>
                            ) : (
                                <Button variant="outline" onClick={() => setCancelConfirm(true)}>
                                    <Trash2 className="size-4" />
                                    Anular recibo
                                </Button>
                            ))}
                    </>
                }
            />

            <MetricStrip
                className="mt-6"
                items={[
                    {
                        icon: Receipt,
                        label: 'Importe',
                        value: formatCurrency(invoice.amount_cents),
                        detail: `Emitido ${formatDate(invoice.issue_date)}`,
                    },
                    {
                        icon: Banknote,
                        label: 'Pagado',
                        value: formatCurrency(invoice.paid_cents),
                        detail: `${payments.length} ${payments.length === 1 ? 'pago registrado' : 'pagos registrados'}`,
                        tone: 'success',
                    },
                    {
                        icon: Wallet,
                        label: 'Saldo',
                        value: formatCurrency(invoice.balance_cents),
                        detail: invoice.balance_cents > 0 ? 'Pendiente de cobro' : 'Cobrado por completo',
                        tone: invoice.balance_cents > 0 ? 'warning' : 'success',
                    },
                    {
                        icon: BellRing,
                        label: 'Vencimiento',
                        value: formatDate(invoice.due_date),
                        detail: invoice.reminder_sent_at
                            ? `Recordatorio ${formatDateTime(invoice.reminder_sent_at)}`
                            : 'Sin recordatorios',
                    },
                ]}
            />

            <div className="mt-4 grid gap-4 xl:grid-cols-3">
                <div className="space-y-4 xl:col-span-2">
                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                            <div>
                                <p className="flex items-center gap-2 text-sm font-semibold">
                                    <Banknote className="size-4 text-primary" />
                                    Pagos registrados
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    Movimientos de cobro asociados a este recibo.
                                </p>
                            </div>
                        </div>

                        {payments.length === 0 ? (
                            <div className="p-4">
                                <EmptyState
                                    icon={Banknote}
                                    title="Todavia no hay pagos registrados"
                                    description="Registra el primer cobro para actualizar el saldo del recibo."
                                />
                            </div>
                        ) : (
                            <div className="overflow-x-auto px-4 py-3">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                            <th className="pb-3 pr-4 font-medium">Fecha</th>
                                            <th className="pb-3 pr-4 font-medium">Metodo</th>
                                            <th className="pb-3 pr-4 font-medium">Importe</th>
                                            <th className="pb-3 pr-4 font-medium">Referencia</th>
                                            <th className="pb-3 font-medium">Registrado por</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {payments.map((payment) => (
                                            <tr key={payment.id} className="border-b last:border-0">
                                                <td className="py-3 pr-4 text-muted-foreground">
                                                    {formatDateTime(payment.paid_at)}
                                                </td>
                                                <td className="py-3 pr-4">{payment.method_label}</td>
                                                <td className="py-3 pr-4 font-medium">
                                                    {formatCurrency(payment.amount_cents)}
                                                </td>
                                                <td className="py-3 pr-4 text-muted-foreground">
                                                    {payment.reference || 'Sin referencia'}
                                                </td>
                                                <td className="py-3 text-muted-foreground">
                                                    {payment.user_name || 'Sistema'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="border-b px-4 py-3">
                            <p className="flex items-center gap-2 text-sm font-semibold">
                                <FileText className="size-4 text-primary" />
                                Datos del recibo
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Concepto, periodo y observaciones.
                            </p>
                        </div>
                        <div className="space-y-4 p-4">
                            <dl className="grid gap-3 sm:grid-cols-2">
                                <div className="rounded-lg border bg-muted/30 p-3">
                                    <dt className="text-xs text-muted-foreground">Concepto</dt>
                                    <dd className="mt-1 text-sm font-medium">{invoice.concept}</dd>
                                </div>
                                <div className="rounded-lg border bg-muted/30 p-3">
                                    <dt className="text-xs text-muted-foreground">Membresia</dt>
                                    <dd className="mt-1 text-sm font-medium">
                                        {invoice.membership
                                            ? `${invoice.membership.plan_name} (${formatDate(invoice.membership.starts_on)} - ${formatDate(invoice.membership.ends_on)})`
                                            : 'Sin membresia asociada'}
                                    </dd>
                                </div>
                                <div className="rounded-lg border bg-muted/30 p-3">
                                    <dt className="text-xs text-muted-foreground">Emision</dt>
                                    <dd className="mt-1 text-sm font-medium">{formatDate(invoice.issue_date)}</dd>
                                </div>
                                <div className="rounded-lg border bg-muted/30 p-3">
                                    <dt className="text-xs text-muted-foreground">Vencimiento</dt>
                                    <dd className="mt-1 text-sm font-medium">{formatDate(invoice.due_date)}</dd>
                                </div>
                            </dl>

                            <div>
                                <p className="text-xs uppercase tracking-wide text-muted-foreground">Observaciones</p>
                                <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
                                    {invoice.notes || 'Sin observaciones.'}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="space-y-4">
                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="flex items-center gap-3 border-b px-4 py-3">
                            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <User className="size-4" />
                            </div>
                            <div>
                                <p className="text-sm font-semibold">Socio</p>
                                <p className="text-xs text-muted-foreground">Datos de contacto</p>
                            </div>
                        </div>
                        <div className="space-y-2 p-4 text-sm">
                            <p className="font-medium">{invoice.member.full_name}</p>
                            <p className="text-muted-foreground">{invoice.member.document_number}</p>
                            <p className="text-muted-foreground">{invoice.member.email || 'Sin correo'}</p>
                            {invoice.member.id && (
                                <Button variant="outline" size="sm" className="mt-2" asChild>
                                    <Link href={`/app/members/${invoice.member.id}`}>Ver ficha</Link>
                                </Button>
                            )}
                        </div>
                    </div>

                    {!invoice.is_payable && (
                        <div className="flex items-start gap-3 rounded-xl border bg-card p-4 text-sm text-muted-foreground">
                            <Wallet className="mt-0.5 size-4 shrink-0 text-primary" />
                            <span>
                                {invoice.status === 'paid'
                                    ? 'Este recibo esta cobrado por completo.'
                                    : 'Este recibo esta anulado y no admite cambios.'}
                            </span>
                        </div>
                    )}

                    {invoice.paid_at && (
                        <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
                            <p className="flex items-center gap-2 font-medium text-foreground">
                                <Receipt className="size-4 text-primary" />
                                Cobrado
                            </p>
                            <p className="mt-2">Pagado el {formatDateTime(invoice.paid_at)}.</p>
                        </div>
                    )}

                    {invoice.cancelled_at && (
                        <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
                            <p className="flex items-center gap-2 font-medium text-foreground">
                                <Trash2 className="size-4 text-destructive" />
                                Anulado
                            </p>
                            <p className="mt-2">Anulado el {formatDateTime(invoice.cancelled_at)}.</p>
                        </div>
                    )}
                </div>
            </div>

            <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Registrar cobro</DialogTitle>
                        <DialogDescription>
                            Saldo pendiente {formatCurrency(invoice.balance_cents)}.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitPayment} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="amount">Importe (EUR)</Label>
                            <Input
                                id="amount"
                                type="number"
                                min="0.01"
                                step="0.01"
                                value={form.data.amount}
                                onChange={(event) => form.setData('amount', event.target.value)}
                            />
                            {form.errors.amount_cents && (
                                <p className="text-xs text-destructive">{form.errors.amount_cents}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="method">Metodo</Label>
                            <Select
                                id="method"
                                value={form.data.method}
                                onChange={(event) => form.setData('method', event.target.value)}
                            >
                                {methods.map((method) => (
                                    <option key={method.value} value={method.value}>
                                        {method.label}
                                    </option>
                                ))}
                            </Select>
                            {form.errors.method && (
                                <p className="text-xs text-destructive">{form.errors.method}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="reference">Referencia</Label>
                            <Input
                                id="reference"
                                value={form.data.reference}
                                onChange={(event) => form.setData('reference', event.target.value)}
                                placeholder="Opcional"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="notes">Notas</Label>
                            <Textarea
                                id="notes"
                                value={form.data.notes}
                                onChange={(event) => form.setData('notes', event.target.value)}
                                placeholder="Observaciones del cobro"
                            />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setPaymentOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                <Banknote className="size-4" />
                                Registrar pago
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </TenantLayout>
    );
}
