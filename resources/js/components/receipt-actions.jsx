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

export async function sendReceiptViaWhatsapp({ receipt, format = 'ticket', phone, gymName }) {
    const digits = (phone || '').replace(/\D/g, '');

    if (!digits) {
        toast.error('Ingresa un número de WhatsApp válido.');
        return false;
    }

    const normalized = digits.length === 9 ? `51${digits}` : digits;
    const formatLabel = format === 'a4' ? 'A4' : 'Ticket 80mm';
    const filename = `boleta-${receipt.number}-${format}.pdf`;

    let signedUrl = `${window.location.origin}${receipt.backendPath}?format=${format}`;

    try {
        const res = await fetch(`/app/receipts/${receipt.type}/${receipt.id}/links`, {
            headers: { Accept: 'application/json' },
            credentials: 'same-origin',
        });

        if (res.ok) {
            const data = await res.json();
            if (data?.[format]) {
                signedUrl = data[format];
            }
        }
    } catch {
        signedUrl = `${window.location.origin}${receipt.backendPath}?format=${format}`;
    }

    const shortMessage = [
        `Hola, te enviamos tu boleta *${receipt.number}* de *${(gymName || 'GIMNASIO').toUpperCase()}* (${formatCurrency(receipt.total_cents)}).`,
        `Ver / descargar PDF (${formatLabel}): ${signedUrl}`,
    ].join('\n');

    try {
        if (typeof navigator !== 'undefined' && navigator.canShare) {
            const pdfRes = await fetch(`${receipt.backendPath}?format=${format}`, { credentials: 'same-origin' });
            if (pdfRes.ok) {
                const blob = await pdfRes.blob();
                const file = new File([blob], filename, { type: 'application/pdf' });
                if (navigator.canShare({ files: [file] })) {
                    await navigator.share({
                        files: [file],
                        title: `Boleta ${receipt.number}`,
                        text: shortMessage,
                    });
                    return true;
                }
            }
        }
    } catch (error) {
        if (error?.name === 'AbortError') {
            return false;
        }
    }

    const anchor = document.createElement('a');
    anchor.href = `${receipt.backendPath}?format=${format}&download=1`;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    window.open(
        `https://wa.me/${normalized}?text=${encodeURIComponent(shortMessage)}`,
        '_blank',
        'noopener,noreferrer',
    );
    toast.success('PDF descargado y WhatsApp abierto con enlace directo al comprobante.');

    return true;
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
    const [sending, setSending] = useState(false);

    const isDisabled = disabled || !receipt;

    const handleWhatsappFormat = async (format) => {
        if (isDisabled || sending) {
            return;
        }

        const digits = (receipt.customerPhone || '').replace(/\D/g, '');

        if (digits) {
            setSending(true);
            await sendReceiptViaWhatsapp({ receipt, format, phone: digits, gymName });
            setSending(false);
            return;
        }

        setPhoneInput('');
        setPhoneModal({ format });
    };

    const submitPhoneModal = async (event) => {
        event.preventDefault();

        if (!phoneModal || sending) {
            return;
        }

        setSending(true);
        const ok = await sendReceiptViaWhatsapp({
            receipt,
            format: phoneModal.format,
            phone: phoneInput,
            gymName,
        });
        setSending(false);

        if (ok) {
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
                                disabled={sending}
                                aria-label={`Enviar boleta ${receipt.number} por WhatsApp`}
                                title="Enviar PDF por WhatsApp (Ticket / A4)"
                            >
                                <MessageCircle className="size-4 text-emerald-600 dark:text-emerald-400" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuLabel>Enviar PDF por WhatsApp</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => handleWhatsappFormat('ticket')}>
                                <Receipt className="size-4" />
                                PDF Ticket 80mm
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleWhatsappFormat('a4')}>
                                <FileText className="size-4" />
                                PDF Formato A4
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
                        <DialogTitle>Enviar PDF por WhatsApp</DialogTitle>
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
                            <Button
                                type="submit"
                                disabled={sending}
                                className="bg-emerald-600 text-white hover:bg-emerald-700"
                            >
                                <MessageCircle className="size-4" />
                                Enviar PDF
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
