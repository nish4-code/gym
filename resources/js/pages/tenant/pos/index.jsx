import { Head, Link, router, useForm } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import {
    Banknote,
    CreditCard,
    Eye,
    Landmark,
    Minus,
    Package,
    PackagePlus,
    Pencil,
    Plus,
    Search,
    ShoppingBag,
    ShoppingCart,
    Smartphone,
    Split,
    Trash2,
    Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { TenantLayout } from '@/layouts/tenant-layout';
import { ConfirmDialog } from '@/components/confirm-dialog';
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
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDebouncedValue } from '@/hooks/use-debounce';
import { MemberPicker } from './member-picker';
import { StockEntryDialog } from './stock-entry-dialog';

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

export default function PosIndex({
    products,
    sales,
    recent_stock_entries: recentStockEntries,
    methods,
    income_summary,
    cash_open,
    can_sell,
    can_manage_products,
    can_manage_cash,
}) {
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('');
    const [cart, setCart] = useState([]);
    const [selectedMember, setSelectedMember] = useState(null);
    const [stockOpen, setStockOpen] = useState(false);
    const [stockPreselected, setStockPreselected] = useState(null);
    const debouncedSearch = useDebouncedValue(search);
    const [payMode, setPayMode] = useState('single');
    const [singleMethod, setSingleMethod] = useState('cash');
    const [reference, setReference] = useState('');
    const [mixedLines, setMixedLines] = useState([
        { method: 'cash', amount: '' },
        { method: 'yape', amount: '' },
    ]);
    const [cartError, setCartError] = useState('');
    const [submittingSale, setSubmittingSale] = useState(false);
    const [productOpen, setProductOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [detailSale, setDetailSale] = useState(null);
    const [confirmSaleOpen, setConfirmSaleOpen] = useState(false);
    const [pendingSalePayload, setPendingSalePayload] = useState(null);

    const productForm = useForm({
        name: '',
        category: 'Bebidas',
        sku: '',
        stock: '20',
        sale_price: '',
        unit_cost: '',
    });

    const editProductForm = useForm({
        name: '',
        category: '',
        stock: '0',
        sale_price: '',
    });

    const categories = useMemo(
        () => Array.from(new Set(products.map((item) => item.category).filter(Boolean))),
        [products],
    );

    const filteredProducts = useMemo(() => {
        const needle = debouncedSearch.trim().toLowerCase();

        return products.filter((item) => {
            if (category && item.category !== category) {
                return false;
            }

            if (!needle) {
                return true;
            }

            return (
                item.name.toLowerCase().includes(needle) ||
                (item.sku ?? '').toLowerCase().includes(needle) ||
                item.category.toLowerCase().includes(needle)
            );
        });
    }, [products, debouncedSearch, category]);

    const cartTotalCents = useMemo(
        () => cart.reduce((sum, item) => sum + item.unit_price_cents * item.quantity, 0),
        [cart],
    );

    const mixedTotalCents = useMemo(
        () => mixedLines.reduce((sum, line) => sum + Math.round(Number(line.amount || 0) * 100), 0),
        [mixedLines],
    );

    const remainingMixedCents = cartTotalCents - mixedTotalCents;

    const addToCart = (product) => {
        if (!can_sell || product.stock <= 0 || product.sale_price_cents <= 0) {
            return;
        }

        setCartError('');
        setCart((current) => {
            const existing = current.find((item) => item.inventory_item_id === product.id);

            if (existing) {
                if (existing.quantity >= product.stock) {
                    return current;
                }

                return current.map((item) =>
                    item.inventory_item_id === product.id ? { ...item, quantity: item.quantity + 1 } : item,
                );
            }

            return [
                ...current,
                {
                    inventory_item_id: product.id,
                    product_name: product.name,
                    unit_price_cents: product.sale_price_cents,
                    max_stock: product.stock,
                    quantity: 1,
                },
            ];
        });
    };

    const updateQuantity = (itemId, delta) => {
        setCartError('');
        setCart((current) =>
            current
                .map((item) => {
                    if (item.inventory_item_id !== itemId) {
                        return item;
                    }

                    const nextQty = item.quantity + delta;

                    if (nextQty <= 0) {
                        return null;
                    }

                    if (nextQty > item.max_stock) {
                        return item;
                    }

                    return { ...item, quantity: nextQty };
                })
                .filter(Boolean),
        );
    };

    const removeFromCart = (itemId) => {
        setCart((current) => current.filter((item) => item.inventory_item_id !== itemId));
    };

    const updateMixedLine = (index, field, value) => {
        setCartError('');
        setMixedLines((current) =>
            current.map((line, itemIndex) => (itemIndex === index ? { ...line, [field]: value } : line)),
        );
    };

    const fillRemainingMixed = (index) => {
        const others = mixedLines.reduce(
            (sum, line, itemIndex) => (itemIndex === index ? sum : sum + Math.round(Number(line.amount || 0) * 100)),
            0,
        );
        const rest = Math.max(0, cartTotalCents - others);
        updateMixedLine(index, 'amount', (rest / 100).toFixed(2));
    };

    const submitSale = (event) => {
        event.preventDefault();
        setCartError('');

        if (cart.length === 0) {
            setCartError('Agrega al menos un producto al carrito.');
            return;
        }

        const payload = {
            member_id: selectedMember?.id ?? null,
            reference: reference.trim() || null,
            items: cart.map((item) => ({
                inventory_item_id: item.inventory_item_id,
                quantity: item.quantity,
            })),
        };

        if (payMode === 'mixed') {
            const validParts = mixedLines
                .map((line) => ({
                    method: line.method,
                    amount_cents: Math.round(Number(line.amount || 0) * 100),
                }))
                .filter((line) => line.amount_cents > 0);

            if (validParts.length < 2) {
                setCartError('En pago mixto ingresa montos en al menos 2 métodos.');
                return;
            }

            const paidSum = validParts.reduce((sum, line) => sum + line.amount_cents, 0);

            if (paidSum !== cartTotalCents) {
                setCartError('La suma del pago mixto debe ser exactamente igual al total de la venta.');
                return;
            }

            payload.payments = validParts;
        } else {
            payload.method = singleMethod;
        }

        setPendingSalePayload(payload);
        setConfirmSaleOpen(true);
    };

    const confirmAndSubmitSale = () => {
        if (!pendingSalePayload) {
            return;
        }

        setSubmittingSale(true);

        router.post('/app/pos/sales', pendingSalePayload, {
            preserveScroll: true,
            onSuccess: (page) => {
                setConfirmSaleOpen(false);
                setPendingSalePayload(null);
                setCart([]);
                setSelectedMember(null);
                setReference('');
                setPayMode('single');
                setSingleMethod('cash');
                setMixedLines([
                    { method: 'cash', amount: '' },
                    { method: 'yape', amount: '' },
                ]);
                const newestSale = page?.props?.sales?.data?.[0];
                if (newestSale) {
                    toast.success(`Venta ${newestSale.number} registrada.`);
                }
            },
            onError: (errors) => {
                setConfirmSaleOpen(false);
                setCartError(errors.items || errors.payments || errors.method || 'No se pudo completar la venta.');
            },
            onFinish: () => setSubmittingSale(false),
        });
    };

    const openEditProduct = (product) => {
        editProductForm.setData({
            name: product.name,
            category: product.category,
            stock: String(product.stock),
            sale_price: ((product.sale_price_cents ?? 0) / 100).toFixed(2),
        });
        editProductForm.clearErrors();
        setEditingProduct(product);
    };

    const submitProduct = (event) => {
        event.preventDefault();
        productForm.transform((data) => ({
            name: data.name,
            category: data.category,
            sku: data.sku || null,
            stock: Number(data.stock || 0),
            sale_price_cents: Math.round(Number(data.sale_price || 0) * 100),
            unit_cost_cents: Math.round(Number(data.unit_cost || 0) * 100),
        }));
        productForm.post('/app/pos/products', {
            preserveScroll: true,
            onSuccess: () => {
                productForm.reset();
                setProductOpen(false);
            },
        });
    };

    const submitEditProduct = (event) => {
        event.preventDefault();

        if (!editingProduct) {
            return;
        }

        editProductForm.transform((data) => ({
            name: data.name,
            category: data.category,
            stock: Number(data.stock || 0),
            sale_price_cents: Math.round(Number(data.sale_price || 0) * 100),
        }));
        editProductForm.patch(`/app/pos/products/${editingProduct.id}`, {
            preserveScroll: true,
            onSuccess: () => setEditingProduct(null),
        });
    };

    const primaryMethods = methods.filter((item) => item.value !== 'other');

    return (
        <TenantLayout>
            <Head title="Punto de venta e ingresos" />

            <PageHeader
                icon={ShoppingBag}
                eyebrow="Cobros y ventas"
                title="Punto de venta"
                description="Vende agua, suplementos, accesorios o pases diarios con descuento automático de stock."
                actions={
                    <>
                        {can_manage_products && (
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setStockPreselected(null);
                                    setStockOpen(true);
                                }}
                            >
                                <PackagePlus className="size-4" />
                                Ingresar stock
                            </Button>
                        )}
                        {can_manage_products && (
                            <Button onClick={() => setProductOpen(true)}>
                                <Plus className="size-4" />
                                Nuevo producto
                            </Button>
                        )}
                    </>
                }
            />

            <div className="mt-5 grid gap-4 xl:grid-cols-3">
                <div className="space-y-4 xl:col-span-2">
                    <div className="rounded-xl border bg-card p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <p className="flex items-center gap-2 text-sm font-semibold">
                                    <Package className="size-4 text-primary" />
                                    Catálogo de productos
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    Haz clic en un producto para agregarlo al carrito.
                                </p>
                            </div>
                            <div className="relative min-w-52 flex-1 sm:max-w-xs">
                                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                    placeholder="Buscar producto o SKU"
                                    className="h-9 pl-9"
                                />
                            </div>
                        </div>

                        {categories.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setCategory('')}
                                    className={cn(
                                        'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                                        category === ''
                                            ? 'border-primary bg-primary/10 text-primary'
                                            : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                                    )}
                                >
                                    Todos
                                </button>
                                {categories.map((item) => (
                                    <button
                                        key={item}
                                        type="button"
                                        onClick={() => setCategory(item)}
                                        className={cn(
                                            'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                                            category === item
                                                ? 'border-primary bg-primary/10 text-primary'
                                                : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                                        )}
                                    >
                                        {item}
                                    </button>
                                ))}
                            </div>
                        )}

                        {filteredProducts.length === 0 ? (
                            <div className="mt-4">
                                <EmptyState
                                    icon={ShoppingBag}
                                    title="No hay productos disponibles"
                                    description="Agrega productos como agua, bebidas, suplementos o accesorios con el boton Nuevo producto."
                                />
                            </div>
                        ) : (
                            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {filteredProducts.map((product) => {
                                    const inCart = cart.find((item) => item.inventory_item_id === product.id);
                                    const outOfStock = product.stock <= 0;
                                    const noPrice = product.sale_price_cents <= 0;

                                    return (
                                        <div
                                            key={product.id}
                                            className={cn(
                                                'flex flex-col justify-between rounded-xl border bg-background p-3.5 transition-colors',
                                                inCart && 'border-primary/60 bg-primary/5',
                                                (outOfStock || noPrice) && 'opacity-70',
                                            )}
                                        >
                                            <div>
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <p className="line-clamp-2 text-sm font-semibold leading-snug">{product.name}</p>
                                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                                            {product.category}
                                                            {product.sku ? ` · ${product.sku}` : ''}
                                                        </p>
                                                    </div>
                                                    {can_manage_products && (
                                                        <div className="flex shrink-0 items-center">
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon"
                                                                className="size-7"
                                                                onClick={() => {
                                                                    setStockPreselected(product);
                                                                    setStockOpen(true);
                                                                }}
                                                                aria-label={`Ingresar stock de ${product.name}`}
                                                                title="Ingresar stock"
                                                            >
                                                                <PackagePlus className="size-3.5" />
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon"
                                                                className="size-7"
                                                                onClick={() => openEditProduct(product)}
                                                                aria-label={`Editar ${product.name}`}
                                                            >
                                                                <Pencil className="size-3.5" />
                                                            </Button>
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="mt-3 flex items-center justify-between gap-2">
                                                    <span className="text-lg font-bold">
                                                        {noPrice ? 'Sin precio' : formatCurrency(product.sale_price_cents)}
                                                    </span>
                                                    <Badge
                                                        variant={
                                                            outOfStock
                                                                ? 'destructive'
                                                                : product.is_low_stock
                                                                  ? 'warning'
                                                                  : 'outline'
                                                        }
                                                    >
                                                        {outOfStock ? 'Agotado' : `${product.stock} en stock`}
                                                    </Badge>
                                                </div>

                                                <div className="mt-2.5">
                                                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                                                        <div
                                                            className={cn(
                                                                'h-full rounded-full transition-all',
                                                                outOfStock
                                                                    ? 'bg-destructive'
                                                                    : product.is_low_stock
                                                                      ? 'bg-amber-500'
                                                                      : 'bg-emerald-500',
                                                            )}
                                                            style={{
                                                                width: `${Math.min(100, Math.round((product.stock / Math.max(product.min_stock * 3, 1)) * 100))}%`,
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 text-[11px] text-muted-foreground">
                                                        <span>Mínimo {product.min_stock}</span>
                                                        {can_manage_products && product.unit_cost_cents > 0 && !noPrice && (
                                                            <span>
                                                                Margen{' '}
                                                                {Math.round(
                                                                    ((product.sale_price_cents - product.unit_cost_cents) /
                                                                        product.sale_price_cents) *
                                                                        100,
                                                                )}
                                                                %
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={inCart ? 'default' : 'outline'}
                                                className="mt-3 w-full"
                                                disabled={!can_sell || outOfStock || noPrice}
                                                onClick={() => addToCart(product)}
                                            >
                                                <Plus className="size-3.5" />
                                                {inCart ? `En carrito (${inCart.quantity})` : 'Agregar'}
                                            </Button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                <div className="space-y-4">
                    <form onSubmit={submitSale} className="rounded-xl border bg-card p-4">
                        <div className="flex items-center justify-between border-b pb-3">
                            <p className="flex items-center gap-2 text-sm font-semibold">
                                <ShoppingCart className="size-4 text-primary" />
                                Carrito de venta
                            </p>
                            {cart.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setCart([])}
                                    className="text-xs text-muted-foreground hover:text-destructive"
                                >
                                    Vaciar
                                </button>
                            )}
                        </div>

                        {cart.length === 0 ? (
                            <div className="py-8 text-center text-xs text-muted-foreground">
                                Selecciona productos del catálogo para iniciar una venta.
                            </div>
                        ) : (
                            <div className="mt-3 divide-y">
                                {cart.map((item) => (
                                    <div key={item.inventory_item_id} className="flex items-center justify-between gap-2 py-2.5">
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium">{item.product_name}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {formatCurrency(item.unit_price_cents)} c/u ·{' '}
                                                <span className="font-semibold text-foreground">
                                                    {formatCurrency(item.unit_price_cents * item.quantity)}
                                                </span>
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="icon"
                                                className="size-7"
                                                onClick={() => updateQuantity(item.inventory_item_id, -1)}
                                            >
                                                <Minus className="size-3" />
                                            </Button>
                                            <span className="w-6 text-center text-xs font-semibold">
                                                {item.quantity}
                                            </span>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="icon"
                                                className="size-7"
                                                disabled={item.quantity >= item.max_stock}
                                                onClick={() => updateQuantity(item.inventory_item_id, 1)}
                                            >
                                                <Plus className="size-3" />
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="size-7 text-muted-foreground hover:text-destructive"
                                                onClick={() => removeFromCart(item.inventory_item_id)}
                                            >
                                                <Trash2 className="size-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="mt-4 space-y-3 border-t pt-3">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>{cart.reduce((sum, item) => sum + item.quantity, 0)} artículos</span>
                                <span>{cart.length} {cart.length === 1 ? 'producto' : 'productos'}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-sm text-muted-foreground">Total</span>
                                <span className="text-xl font-bold">{formatCurrency(cartTotalCents)}</span>
                            </div>

                            <div className="space-y-1.5">
                                <Label>Cliente (opcional)</Label>
                                <MemberPicker
                                    endpoint="/app/pos/members"
                                    value={selectedMember}
                                    onChange={setSelectedMember}
                                    placeholder="Escribe DNI o nombre, o deja cliente de paso"
                                />
                                {!selectedMember && (
                                    <p className="text-[11px] text-muted-foreground">Sin cliente se registra como cliente de paso.</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label>Forma de pago</Label>
                                <div className="grid grid-cols-3 gap-1.5">
                                    {primaryMethods.map((item) => {
                                        const Icon = methodIcons[item.value] ?? Wallet;
                                        const active = payMode === 'single' && singleMethod === item.value;

                                        return (
                                            <button
                                                key={item.value}
                                                type="button"
                                                onClick={() => {
                                                    setPayMode('single');
                                                    setSingleMethod(item.value);
                                                    setCartError('');
                                                }}
                                                className={cn(
                                                    'flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-medium transition-colors',
                                                    active
                                                        ? 'border-primary bg-primary/10 text-primary'
                                                        : 'bg-background text-muted-foreground hover:bg-accent hover:text-foreground',
                                                )}
                                            >
                                                <Icon className="size-3.5 shrink-0" />
                                                <span className="truncate">{item.label}</span>
                                            </button>
                                        );
                                    })}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setPayMode('mixed');
                                            setCartError('');
                                        }}
                                        className={cn(
                                            'flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-medium transition-colors',
                                            payMode === 'mixed'
                                                ? 'border-primary bg-primary/10 text-primary'
                                                : 'bg-background text-muted-foreground hover:bg-accent hover:text-foreground',
                                        )}
                                    >
                                        <Split className="size-3.5 shrink-0" />
                                        <span>Mixto</span>
                                    </button>
                                </div>
                            </div>

                            {payMode === 'single' ? (
                                singleMethod !== 'cash' && (
                                    <div className="space-y-1.5">
                                        <Label htmlFor="pos-ref">Nro. operación (opcional)</Label>
                                        <Input
                                            id="pos-ref"
                                            value={reference}
                                            onChange={(event) => setReference(event.target.value)}
                                            placeholder="Ej. 482910"
                                        />
                                    </div>
                                )
                            ) : (
                                <div className="space-y-2">
                                    {mixedLines.map((line, index) => (
                                        <div key={index} className="flex items-center gap-1.5">
                                            <Select
                                                value={line.method}
                                                onChange={(event) => updateMixedLine(index, 'method', event.target.value)}
                                                className="w-32 shrink-0"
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
                                                onChange={(event) => updateMixedLine(index, 'amount', event.target.value)}
                                            />
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                className="shrink-0 px-2 text-xs"
                                                onClick={() => fillRemainingMixed(index)}
                                            >
                                                Resto
                                            </Button>
                                        </div>
                                    ))}
                                    <p
                                        className={cn(
                                            'text-right text-xs font-medium',
                                            remainingMixedCents === 0
                                                ? 'text-emerald-600 dark:text-emerald-400'
                                                : 'text-muted-foreground',
                                        )}
                                    >
                                        {remainingMixedCents === 0
                                            ? 'Monto exacto'
                                            : remainingMixedCents > 0
                                              ? `Falta ${formatCurrency(remainingMixedCents)}`
                                              : `Excede ${formatCurrency(Math.abs(remainingMixedCents))}`}
                                    </p>
                                </div>
                            )}

                            {cartError && <p className="text-xs text-destructive">{cartError}</p>}

                            <Button
                                type="submit"
                                className="w-full"
                                disabled={!can_sell || submittingSale || cart.length === 0}
                            >
                                <Banknote className="size-4" />
                                Cobrar venta {cartTotalCents > 0 ? formatCurrency(cartTotalCents) : ''}
                            </Button>
                        </div>
                    </form>
                </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div>
                        <p className="text-sm font-semibold">Ventas recientes del POS</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {sales.total} {sales.total === 1 ? 'venta registrada' : 'ventas registradas'}.
                        </p>
                    </div>
                    <Badge variant="outline">{sales.data.length} en esta página</Badge>
                </div>

                {sales.data.length === 0 ? (
                    <div className="p-4">
                        <EmptyState
                            icon={ShoppingBag}
                            title="Todavía no hay ventas registradas"
                            description="Las ventas de productos que registres en el POS apareceran aquí."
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

            <StockEntryDialog
                open={stockOpen}
                onClose={() => {
                    setStockOpen(false);
                    setStockPreselected(null);
                }}
                products={products}
                preselected={stockPreselected}
                recentEntries={recentStockEntries}
            />

            <Dialog open={productOpen} onOpenChange={setProductOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Nuevo producto para venta</DialogTitle>
                        <DialogDescription>
                            Se guarda en inventario y queda disponible de inmediato en el punto de venta.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitProduct} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="prod-name">Nombre *</Label>
                            <Input
                                id="prod-name"
                                value={productForm.data.name}
                                onChange={(event) => productForm.setData('name', event.target.value)}
                                placeholder="Agua mineral 625ml"
                            />
                            {productForm.errors.name && (
                                <p className="text-xs text-destructive">{productForm.errors.name}</p>
                            )}
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="prod-cat">Categoría *</Label>
                                <Input
                                    id="prod-cat"
                                    value={productForm.data.category}
                                    onChange={(event) => productForm.setData('category', event.target.value)}
                                    placeholder="Bebidas"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="prod-stock">Stock inicial *</Label>
                                <Input
                                    id="prod-stock"
                                    type="number"
                                    min="0"
                                    value={productForm.data.stock}
                                    onChange={(event) => productForm.setData('stock', event.target.value)}
                                />
                            </div>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="prod-price">Precio de venta (S/) *</Label>
                                <Input
                                    id="prod-price"
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={productForm.data.sale_price}
                                    onChange={(event) => productForm.setData('sale_price', event.target.value)}
                                    placeholder="3.50"
                                />
                                {productForm.errors.sale_price_cents && (
                                    <p className="text-xs text-destructive">{productForm.errors.sale_price_cents}</p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="prod-cost">Costo unitario (S/)</Label>
                                <Input
                                    id="prod-cost"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={productForm.data.unit_cost}
                                    onChange={(event) => productForm.setData('unit_cost', event.target.value)}
                                    placeholder="1.50"
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setProductOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={productForm.processing}>
                                Guardar producto
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={Boolean(editingProduct)} onOpenChange={(open) => !open && setEditingProduct(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Editar producto</DialogTitle>
                        <DialogDescription>Actualiza el precio de venta o el stock disponible.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitEditProduct} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="edit-prod-name">Nombre *</Label>
                            <Input
                                id="edit-prod-name"
                                value={editProductForm.data.name}
                                onChange={(event) => editProductForm.setData('name', event.target.value)}
                            />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-prod-cat">Categoría</Label>
                                <Input
                                    id="edit-prod-cat"
                                    value={editProductForm.data.category}
                                    onChange={(event) => editProductForm.setData('category', event.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-prod-price">Precio (S/)</Label>
                                <Input
                                    id="edit-prod-price"
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={editProductForm.data.sale_price}
                                    onChange={(event) => editProductForm.setData('sale_price', event.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-prod-stock">Stock</Label>
                                <Input
                                    id="edit-prod-stock"
                                    type="number"
                                    min="0"
                                    value={editProductForm.data.stock}
                                    onChange={(event) => editProductForm.setData('stock', event.target.value)}
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setEditingProduct(null)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={editProductForm.processing}>
                                Guardar cambios
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
            <ConfirmDialog
                open={confirmSaleOpen}
                onOpenChange={setConfirmSaleOpen}
                variant="default"
                title="Confirmar venta"
                description={`Vas a cobrar ${formatCurrency(cartTotalCents)} por ${cart.reduce((sum, item) => sum + item.quantity, 0)} producto(s). Se descontara el stock automaticamente.`}
                confirmLabel={`Si, cobrar ${formatCurrency(cartTotalCents)}`}
                processing={submittingSale}
                onConfirm={confirmAndSubmitSale}
            />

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
