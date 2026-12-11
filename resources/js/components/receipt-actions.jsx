import { useState } from 'react';
import { usePage } from '@inertiajs/react';
import { Download, FileText, MessageCircle, Printer, Receipt } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/format';

export function buildWhatsappText(receipt, gymName, format = 'ticket') {
    const formatLabel = format === 'a4' ? 'A4' : 'Ticket 80mm';
    const pdfUrl =
        typeof window !== 'undefined' ? `${window.location.origin}${receipt.backendPath}?format=${format}` : '';

    const lines = [
        `*${(gymName || 'GIMNASIO').toUpperCase()}*`,
        `Boleta (${formatLabel}): ${receipt.number}`,
        `Fecha: ${receipt.dateLabel}`,
        `Cliente: ${receipt.customerName}`,
    ];

    if (receipt.customerDocument) {
        lines.push(`Documento: ${receipt.customerDocument}`);
    }

    if (receipt.validityLabel) {
        lines.push(`Vigencia: ${receipt.validityLabel}`);
    }

    lines.push('------------------------');

    for (const item of receipt.items) {
        const qtyPrefix = item.quantity > 1 ? `${item.quantity}x ` : '';
        lines.push(`${qtyPrefix}${item.name} — ${formatCurrency(item.subtotal_cents)}`);
    }

    lines.push('------------------------');
    lines.push(`*TOTAL: ${formatCurrency(receipt.total_cents)}*`);

    if (receipt.paid_cents !== undefined && receipt.paid_cents !== null) {
        lines.push(`Pagado: ${formatCurrency(receipt.paid_cents)}`);
    }

    if (receipt.balance_cents > 0) {
        lines.push(`Saldo pendiente: ${formatCurrency(receipt.balance_cents)}`);
    }

    if (receipt.payments?.length > 0) {
        const summary = receipt.payments
            .map((part) => `${part.label}: ${formatCurrency(part.amount_cents)}`)
            .join(' | ');
        lines.push(`Forma de pago: ${summary}`);
    } else if (receipt.paymentLabel) {
        lines.push(`Forma de pago: ${receipt.paymentLabel}`);
    }

    if (receipt.statusLabel) {
        lines.push(`Estado: ${receipt.statusLabel}`);
    }

    if (pdfUrl) {
        lines.push(`PDF (${formatLabel}): ${pdfUrl}`);
    }

    lines.push('------------------------');
    lines.push('Gracias por entrenar con nosotros.');

    return lines.join('\n');
}

export function buildPosReceipt(sale) {
    if (!sale) {
        return null;
    }

    const payments =
        Array.isArray(sale.payment_breakdown) && sale.payment_breakdown.length > 0
            ? sale.payment_breakdown.map((part) => ({
                  label: part.label,
                  amount_cents: part.amount_cents,
              }))
            : [{ label: sale.payment_method_label, amount_cents: sale.total_cents }];

    return {
        id: sale.id,
        type: 'pos',
        backendPath: `/app/receipts/pos/${sale.id}`,
        number: sale.number,
        dateLabel: formatDateTime(sale.sold_at),
        cashier: sale.user_name || 'Recepcion',
        customerName: sale.member_name || 'Cliente de paso',
        customerDocument: sale.member_document || null,
        customerPhone: sale.member_phone || '',
        items: (sale.items ?? []).map((item) => ({
            name: item.product_name,
            quantity: item.quantity,
            unit_price_cents: item.unit_price_cents,
            subtotal_cents: item.subtotal_cents,
        })),
        total_cents: sale.total_cents,
        paid_cents: sale.total_cents,
        balance_cents: 0,
        payments,
        paymentLabel: sale.payment_method_label,
        statusLabel: 'Pagado',
        validityLabel: null,
    };
}

export function buildInvoiceReceipt(invoice, paymentsList = null) {
    if (!invoice) {
        return null;
    }

    const rawPayments = paymentsList ?? invoice.payments_summary ?? [];
    const payments = rawPayments.map((part) => ({
        label: part.method_label,
        amount_cents: part.amount_cents,
    }));

    const validityLabel = invoice.membership
        ? `${formatDate(invoice.membership.starts_on)} al ${formatDate(invoice.membership.ends_on)}`
        : null;

    return {
        id: invoice.id,
        type: 'invoice',
        backendPath: `/app/receipts/invoice/${invoice.id}`,
        number: invoice.number,
        dateLabel: formatDate(invoice.issue_date),
        cashier: 'Recepcion',
        customerName: invoice.member?.full_name || 'Cliente',
        customerDocument: invoice.member?.document_number || null,
        customerPhone: invoice.member?.phone || '',
        items: [
            {
                name: invoice.concept,
                quantity: 1,
                unit_price_cents: invoice.amount_cents,
                subtotal_cents: invoice.amount_cents,
            },
        ],
        total_cents: invoice.amount_cents,
        paid_cents: invoice.paid_cents ?? 0,
        balance_cents: invoice.balance_cents ?? 0,
        payments,
        paymentLabel: payments.length === 0 ? 'Pendiente' : null,
        statusLabel: invoice.status_label,
        validityLabel,
    };
}

export function ReceiptActions({ receipt, disabled = false }) {
    const { tenant } = usePage().props;
    const gymName = tenant?.name ?? 'Pulso';
    const [phoneModal, setPhoneModal] = useState(null);
    const [phoneInput, setPhoneInput] = useState('');

    const isDisabled = disabled || !receipt;

    const openWhatsapp = (rawPhone, format) => {
        const digits = (rawPhone || '').replace(/\D/g, '');

        if (!digits) {
            toast.error('Ingresa un número de WhatsApp válido.');
            return false;
        }

        const normalized = digits.length === 9 ? `51${digits}` : digits;
        const text = buildWhatsappText(receipt, gymName, format);
        window.open(`https://wa.me/${normalized}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
        return true;
    };

    const handleWhatsappFormat = (format) => {
        if (isDisabled) {
            return;
        }

        const digits = (receipt.customerPhone || '').replace(/\D/g, '');

        if (digits) {
            openWhatsapp(digits, format);
            return;
        }

        setPhoneInput('');
        setPhoneModal({ format });
    };

    const submitPhoneModal = (event) => {
        event.preventDefault();

        if (!phoneModal) {
            return;
        }

        if (openWhatsapp(phoneInput, phoneModal.format)) {
            setPhoneModal(null);
        }
    };

    return (
        <>
            {isDisabled ? (
                <>
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled
                        aria-label="WhatsApp no disponible"
                        title="WhatsApp no disponible"
                    >
                        <MessageCircle className="size-4" />
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled
                        aria-label="Impresión no disponible"
                        title="Impresión no disponible"
                    >
                        <Printer className="size-4" />
                    </Button>
                </>
            ) : (
                <>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label={`Enviar boleta ${receipt.number} por WhatsApp`}
                                title="Enviar por WhatsApp (Ticket / A4)"
                            >
                                <MessageCircle className="size-4 text-emerald-600 dark:text-emerald-400" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuLabel>Enviar por WhatsApp</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => handleWhatsappFormat('ticket')}>
                                <Receipt className="size-4" />
                                Enviar Ticket 80mm
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleWhatsappFormat('a4')}>
                                <FileText className="size-4" />
                                Enviar Formato A4
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label={`Imprimir o descargar PDF ${receipt.number}`}
                                title="Imprimir / Descargar PDF (Ticket / A4)"
                            >
                                <Printer className="size-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuLabel>Imprimir / PDF</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem asChild>
                                <a href={`${receipt.backendPath}?format=ticket`} target="_blank" rel="noreferrer">
                                    <Receipt className="size-4" />
                                    Imprimir Ticket 80mm
                                </a>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                                <a href={`${receipt.backendPath}?format=a4`} target="_blank" rel="noreferrer">
                                    <FileText className="size-4" />
                                    Imprimir Formato A4
                                </a>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem asChild>
                                <a href={`${receipt.backendPath}?format=ticket&download=1`} download>
                                    <Download className="size-4" />
                                    Descargar Ticket PDF
                                </a>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                                <a href={`${receipt.backendPath}?format=a4&download=1`} download>
                                    <Download className="size-4" />
                                    Descargar A4 PDF
                                </a>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </>
            )}

            <Dialog open={Boolean(phoneModal)} onOpenChange={(open) => !open && setPhoneModal(null)}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Enviar por WhatsApp</DialogTitle>
                        <DialogDescription>
                            Boleta {receipt?.number} ({phoneModal?.format === 'a4' ? 'Formato A4' : 'Ticket 80mm'}).
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitPhoneModal} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="wa-phone-quick">Número de WhatsApp</Label>
                            <Input
                                id="wa-phone-quick"
                                value={phoneInput}
                                onChange={(event) => setPhoneInput(event.target.value)}
                                placeholder="999 000 000"
                                autoFocus
                            />
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setPhoneModal(null)}>
                                Cancelar
                            </Button>
                            <Button type="submit" className="bg-emerald-600 text-white hover:bg-emerald-700">
                                <MessageCircle className="size-4" />
                                Enviar
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
