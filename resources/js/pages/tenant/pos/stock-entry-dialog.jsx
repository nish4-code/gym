import { useEffect, useMemo, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import { Minus, PackagePlus, Plus, Search, Trash2, Truck, X } from 'lucide-react';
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
import { useDebouncedValue } from '@/hooks/use-debounce';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const quickAmounts = [6, 12, 24, 50];

export function StockEntryDialog({ open, onClose, products, preselected, recentEntries }) {
    const [lines, setLines] = useState([]);
    const [search, setSearch] = useState('');
    const [supplier, setSupplier] = useState('');
    const [reference, setReference] = useState('');
    const [errors, setErrors] = useState({});
    const [processing, setProcessing] = useState(false);
    const lastPreselected = useRef(null);
    const debouncedSearch = useDebouncedValue(search);

    useEffect(() => {
        if (!open) {
            lastPreselected.current = null;
            return;
        }

        if (!preselected || lastPreselected.current === preselected.id) {
            return;
        }

        lastPreselected.current = preselected.id;

        setLines((current) =>
            current.some((line) => line.inventory_item_id === preselected.id)
                ? current
                : [
                      ...current,
                      {
                          inventory_item_id: preselected.id,
                          name: preselected.name,
                          stock: preselected.stock,
                          quantity: '',
                          unit_cost: ((preselected.unit_cost_cents ?? 0) / 100).toFixed(2),
                      },
                  ],
        );
    }, [open, preselected]);

    const suggestions = useMemo(() => {
        const needle = debouncedSearch.trim().toLowerCase();

        if (!needle) {
            return [];
        }

        return products
            .filter(
                (item) =>
                    !lines.some((line) => line.inventory_item_id === item.id) &&
                    (item.name.toLowerCase().includes(needle) ||
                        (item.sku ?? '').toLowerCase().includes(needle) ||
                        (item.category ?? '').toLowerCase().includes(needle)),
            )
            .slice(0, 6);
    }, [products, lines, debouncedSearch]);

    const totals = useMemo(() => {
        const units = lines.reduce((sum, line) => sum + (Number(line.quantity) || 0), 0);
        const cost = lines.reduce(
            (sum, line) => sum + (Number(line.quantity) || 0) * Math.round(Number(line.unit_cost || 0) * 100),
            0,
        );

        return { units, cost };
    }, [lines]);

    const addLine = (product) => {
        setLines((current) => [
            ...current,
            {
                inventory_item_id: product.id,
                name: product.name,
                stock: product.stock,
                quantity: '',
                unit_cost: ((product.unit_cost_cents ?? 0) / 100).toFixed(2),
            },
        ]);
        setSearch('');
    };

    const updateLine = (id, patch) => {
        setErrors({});
        setLines((current) => current.map((line) => (line.inventory_item_id === id ? { ...line, ...patch } : line)));
    };

    const bumpQuantity = (id, amount) => {
        setLines((current) =>
            current.map((line) =>
                line.inventory_item_id === id
                    ? { ...line, quantity: String(Math.max(0, (Number(line.quantity) || 0) + amount)) }
                    : line,
            ),
        );
    };

    const removeLine = (id) => {
        setLines((current) => current.filter((line) => line.inventory_item_id !== id));
    };

    const reset = () => {
        setLines([]);
        setSearch('');
        setSupplier('');
        setReference('');
        setErrors({});
    };

    const close = () => {
        reset();
        onClose();
    };

    const submit = (event) => {
        event.preventDefault();

        const valid = lines.filter((line) => Number(line.quantity) > 0);

        if (valid.length === 0) {
            setErrors({ entries: 'Indica la cantidad que ingresa de al menos un producto.' });
            return;
        }

        setProcessing(true);

        router.post(
            '/app/pos/stock',
            {
                supplier: supplier.trim() || null,
                reference: reference.trim() || null,
                entries: valid.map((line) => ({
                    inventory_item_id: line.inventory_item_id,
                    quantity: Number(line.quantity),
                    unit_cost_cents: Math.round(Number(line.unit_cost || 0) * 100),
                })),
            },
            {
                preserveScroll: true,
                onSuccess: () => close(),
                onError: (serverErrors) => setErrors(serverErrors),
                onFinish: () => setProcessing(false),
            },
        );
    };

    return (
        <Dialog open={open} onOpenChange={(next) => !next && close()}>
            <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <PackagePlus className="size-5 text-primary" />
                        Ingreso de stock
                    </DialogTitle>
                    <DialogDescription>
                        Registra una compra o reposición. Se suma al stock actual y queda guardada en el historial.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={submit} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="stock-search">Agregar producto</Label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                id="stock-search"
                                value={search}
                                autoComplete="off"
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Busca por nombre, SKU o categoría"
                                className="pl-9"
                            />
                        </div>
                        {search.trim() && search === debouncedSearch && suggestions.length === 0 && (
                            <p className="text-xs text-muted-foreground">No se encontraron productos disponibles.</p>
                        )}
                        {suggestions.length > 0 && (
                            <div className="divide-y overflow-hidden rounded-lg border bg-background">
                                {suggestions.map((product) => (
                                    <button
                                        key={product.id}
                                        type="button"
                                        onClick={() => addLine(product)}
                                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-accent"
                                    >
                                        <span className="min-w-0">
                                            <span className="block truncate font-medium">{product.name}</span>
                                            <span className="block text-xs text-muted-foreground">
                                                {product.category}
                                                {product.sku ? ` · ${product.sku}` : ''}
                                            </span>
                                        </span>
                                        <Badge variant="outline">Stock: {product.stock}</Badge>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {lines.length === 0 ? (
                        <div className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                            Busca un producto para empezar a registrar el ingreso.
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {lines.map((line) => {
                                const quantity = Number(line.quantity) || 0;

                                return (
                                    <div key={line.inventory_item_id} className="rounded-lg border bg-muted/20 p-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-semibold">{line.name}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    Stock actual {line.stock}
                                                    {quantity > 0 && (
                                                        <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                                            {' '}
                                                            → quedará en {line.stock + quantity}
                                                        </span>
                                                    )}
                                                </p>
                                            </div>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="size-7 shrink-0 text-muted-foreground hover:text-destructive"
                                                onClick={() => removeLine(line.inventory_item_id)}
                                                aria-label={`Quitar ${line.name}`}
                                            >
                                                <Trash2 className="size-3.5" />
                                            </Button>
                                        </div>

                                        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_9rem]">
                                            <div className="space-y-1.5">
                                                <Label className="text-xs">Cantidad que ingresa</Label>
                                                <div className="flex items-center gap-1.5">
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="icon"
                                                        className="size-9 shrink-0"
                                                        onClick={() => bumpQuantity(line.inventory_item_id, -1)}
                                                        aria-label="Restar"
                                                    >
                                                        <Minus className="size-3.5" />
                                                    </Button>
                                                    <Input
                                                        type="number"
                                                        min="0"
                                                        inputMode="numeric"
                                                        value={line.quantity}
                                                        onChange={(event) =>
                                                            updateLine(line.inventory_item_id, {
                                                                quantity: event.target.value,
                                                            })
                                                        }
                                                        placeholder="0"
                                                        className="text-center"
                                                    />
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="icon"
                                                        className="size-9 shrink-0"
                                                        onClick={() => bumpQuantity(line.inventory_item_id, 1)}
                                                        aria-label="Sumar"
                                                    >
                                                        <Plus className="size-3.5" />
                                                    </Button>
                                                </div>
                                                <div className="flex flex-wrap gap-1">
                                                    {quickAmounts.map((amount) => (
                                                        <button
                                                            key={amount}
                                                            type="button"
                                                            onClick={() => bumpQuantity(line.inventory_item_id, amount)}
                                                            className="rounded-full border bg-background px-2.5 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
                                                        >
                                                            +{amount}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label className="text-xs">Costo unitario (S/)</Label>
                                                <Input
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    inputMode="decimal"
                                                    value={line.unit_cost}
                                                    onChange={(event) =>
                                                        updateLine(line.inventory_item_id, {
                                                            unit_cost: event.target.value,
                                                        })
                                                    }
                                                />
                                                {quantity > 0 && (
                                                    <p className="text-xs text-muted-foreground">
                                                        Subtotal{' '}
                                                        {formatCurrency(
                                                            quantity * Math.round(Number(line.unit_cost || 0) * 100),
                                                        )}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="stock-supplier" className="flex items-center gap-1.5">
                                <Truck className="size-3.5" />
                                Proveedor (opcional)
                            </Label>
                            <Input
                                id="stock-supplier"
                                value={supplier}
                                onChange={(event) => setSupplier(event.target.value)}
                                placeholder="Distribuidora o tienda"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="stock-reference">Factura o referencia (opcional)</Label>
                            <Input
                                id="stock-reference"
                                value={reference}
                                onChange={(event) => setReference(event.target.value)}
                                placeholder="F001-00234"
                            />
                        </div>
                    </div>

                    {(errors.entries || errors.supplier || errors.reference) && (
                        <p className="text-xs text-destructive">{errors.entries || errors.supplier || errors.reference}</p>
                    )}

                    {recentEntries.length > 0 && lines.length === 0 && (
                        <div className="rounded-lg border bg-muted/20">
                            <p className="border-b px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Últimos ingresos
                            </p>
                            <div className="divide-y">
                                {recentEntries.slice(0, 5).map((entry) => (
                                    <div key={entry.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                                        <span className="min-w-0">
                                            <span className="block truncate font-medium text-foreground">
                                                +{entry.quantity} {entry.product_name}
                                            </span>
                                            <span className="text-muted-foreground">
                                                {formatDateTime(entry.occurred_at)}
                                                {entry.supplier ? ` · ${entry.supplier}` : ''}
                                            </span>
                                        </span>
                                        <span className="shrink-0 text-muted-foreground">
                                            {formatCurrency(entry.total_cents)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <DialogFooter className="items-center gap-2 sm:justify-between">
                        <div className={cn('text-sm', totals.units === 0 && 'text-muted-foreground')}>
                            <span className="font-semibold">{totals.units}</span> unidades ·{' '}
                            <span className="font-semibold">{formatCurrency(totals.cost)}</span>
                        </div>
                        <div className="flex gap-2">
                            <Button type="button" variant="ghost" onClick={close}>
                                <X className="size-4" />
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={processing || totals.units === 0}>
                                <PackagePlus className="size-4" />
                                Registrar ingreso
                            </Button>
                        </div>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
