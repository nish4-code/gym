<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\CashMovementType;
use App\Enums\CashSessionStatus;
use App\Enums\InventoryMovementType;
use App\Enums\PaymentMethod;
use App\Http\Controllers\Controller;
use App\Models\CashMovement;
use App\Models\CashSession;
use App\Models\InventoryItem;
use App\Models\InventoryMovement;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\PosSale;
use App\Models\PosSaleItem;
use App\Support\AuditLogger;
use App\Support\IncomeSummary;
use App\Support\MemberLookup;
use App\Support\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PosController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Invoice::class);

        $salesByItem = PosSaleItem::query()
            ->whereNotNull('inventory_item_id')
            ->selectRaw('inventory_item_id, SUM(quantity) as total_qty, SUM(subtotal_cents) as total_cents')
            ->groupBy('inventory_item_id')
            ->get()
            ->keyBy('inventory_item_id');

        $products = InventoryItem::query()
            ->where('is_active', true)
            ->where('is_sellable', true)
            ->orderBy('category')
            ->orderBy('name')
            ->get()
            ->map(function (InventoryItem $item) use ($salesByItem) {
                $sold = $salesByItem->get($item->id);

                return [
                    'id' => $item->id,
                    'name' => $item->name,
                    'sku' => $item->sku,
                    'category' => $item->category,
                    'unit' => $item->unit,
                    'stock' => $item->stock,
                    'min_stock' => $item->min_stock,
                    'unit_cost_cents' => $item->unit_cost_cents,
                    'sale_price_cents' => $item->sale_price_cents,
                    'is_low_stock' => $item->isLowStock(),
                    'sold_count' => (int) ($sold->total_qty ?? 0),
                    'sold_total_cents' => (int) ($sold->total_cents ?? 0),
                ];
            });

        $recentMovements = InventoryMovement::query()
            ->with(['item', 'user'])
            ->where('type', InventoryMovementType::Purchase->value)
            ->latest('occurred_at')
            ->limit(8)
            ->get()
            ->map(fn (InventoryMovement $movement) => [
                'id' => $movement->id,
                'product_name' => $movement->item?->name,
                'quantity' => $movement->quantity,
                'unit_cost_cents' => $movement->unit_cost_cents,
                'total_cents' => $movement->total_cents,
                'supplier' => $movement->supplier,
                'reference' => $movement->reference,
                'user_name' => $movement->user?->name,
                'occurred_at' => $movement->occurred_at?->toIso8601String(),
            ]);

        $openCash = CashSession::where('status', CashSessionStatus::Open->value)
            ->latest('opened_at')
            ->first();

        $lastSaleId = $request->session()->get('pos_sale_id');
        $lastSale = $lastSaleId
            ? PosSale::query()->with(['member', 'user', 'items'])->find($lastSaleId)
            : null;

        return Inertia::render('tenant/pos/index', [
            'products' => $products,
            'last_sale' => $lastSale ? [
                'id' => $lastSale->id,
                'number' => $lastSale->number,
                'total_cents' => $lastSale->total_cents,
                'payment_method' => $lastSale->payment_method,
                'payment_method_label' => $this->methodLabel($lastSale->payment_method),
                'payment_breakdown' => $lastSale->payment_breakdown,
                'reference' => $lastSale->reference,
                'notes' => $lastSale->notes,
                'sold_at' => $lastSale->sold_at?->toIso8601String(),
                'member_name' => $lastSale->member?->fullName(),
                'member_document' => $lastSale->member?->document_number,
                'member_phone' => $lastSale->member?->phone,
                'user_name' => $lastSale->user?->name,
                'items' => $lastSale->items->map(fn (PosSaleItem $item) => [
                    'id' => $item->id,
                    'product_name' => $item->product_name,
                    'quantity' => $item->quantity,
                    'unit_price_cents' => $item->unit_price_cents,
                    'subtotal_cents' => $item->subtotal_cents,
                ])->values()->all(),
            ] : null,
            'recent_stock_entries' => $recentMovements,
            'methods' => array_map(
                fn (PaymentMethod $method) => ['value' => $method->value, 'label' => $method->label()],
                PaymentMethod::cases(),
            ),
            'cash_open' => $openCash !== null,
            'can_sell' => $request->user()->can('create', Invoice::class),
            'can_manage_products' => $request->user()->role->canManageBilling(),
            'can_manage_cash' => $request->user()->role->canManageCash(),
        ]);
    }

    public function sales(Request $request): Response
    {
        $this->authorize('viewAny', Invoice::class);

        $search = trim($request->string('search')->toString());
        $method = $request->string('method')->toString();
        $from = $request->string('from')->toString();
        $to = $request->string('to')->toString();

        $sales = PosSale::query()
            ->with(['member', 'user', 'items'])
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($sub) use ($search) {
                    $sub->where('number', 'like', "%{$search}%")
                        ->orWhere('reference', 'like', "%{$search}%")
                        ->orWhereHas('member', function ($m) use ($search) {
                            $m->where('first_name', 'like', "%{$search}%")
                                ->orWhere('last_name', 'like', "%{$search}%")
                                ->orWhere('document_number', 'like', "%{$search}%");
                        })
                        ->orWhereHas('items', function ($i) use ($search) {
                            $i->where('product_name', 'like', "%{$search}%");
                        });
                });
            })
            ->when($method !== '', fn ($query) => $query->where('payment_method', $method))
            ->when($from !== '', fn ($query) => $query->whereDate('sold_at', '>=', $from))
            ->when($to !== '', fn ($query) => $query->whereDate('sold_at', '<=', $to))
            ->latest('sold_at')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('tenant/pos/sales', [
            'sales' => $sales->through(fn (PosSale $sale) => [
                'id' => $sale->id,
                'number' => $sale->number,
                'total_cents' => $sale->total_cents,
                'payment_method' => $sale->payment_method,
                'payment_method_label' => $this->methodLabel($sale->payment_method),
                'payment_breakdown' => $sale->payment_breakdown,
                'reference' => $sale->reference,
                'notes' => $sale->notes,
                'sold_at' => $sale->sold_at?->toIso8601String(),
                'member_name' => $sale->member?->fullName(),
                'member_document' => $sale->member?->document_number,
                'member_phone' => $sale->member?->phone,
                'user_name' => $sale->user?->name,
                'items' => $sale->items->map(fn (PosSaleItem $item) => [
                    'id' => $item->id,
                    'product_name' => $item->product_name,
                    'quantity' => $item->quantity,
                    'unit_price_cents' => $item->unit_price_cents,
                    'subtotal_cents' => $item->subtotal_cents,
                ])->values()->all(),
            ]),
            'filters' => [
                'search' => $search,
                'method' => $method,
                'from' => $from,
                'to' => $to,
            ],
            'methods' => [
                ...array_map(
                    fn (PaymentMethod $item) => ['value' => $item->value, 'label' => $item->label()],
                    PaymentMethod::cases(),
                ),
                ['value' => 'mixed', 'label' => 'Pago mixto'],
            ],
        ]);
    }

    public function lookupMembers(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Invoice::class);

        $term = $request->string('q')->toString();

        return response()->json([
            'query' => $term,
            'results' => MemberLookup::search($term, 6, true)
                ->map(fn (Member $member) => MemberLookup::present($member))
                ->values(),
        ]);
    }

    public function storeStock(Request $request): RedirectResponse
    {
        abort_unless($request->user()->role->canManageBilling(), 403);

        $tenantId = TenantContext::id();

        $data = $request->validate([
            'entries' => ['required', 'array', 'min:1', 'max:50'],
            'entries.*.inventory_item_id' => [
                'required',
                Rule::exists('inventory_items', 'id')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->whereNull('deleted_at')),
            ],
            'entries.*.quantity' => ['required', 'integer', 'min:1', 'max:100000'],
            'entries.*.unit_cost_cents' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'supplier' => ['nullable', 'string', 'max:120'],
            'reference' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $user = $request->user();
        $totalUnits = 0;

        DB::transaction(function () use ($data, $user, &$totalUnits) {
            foreach ($data['entries'] as $entry) {
                $item = InventoryItem::lockForUpdate()->findOrFail($entry['inventory_item_id']);
                $quantity = (int) $entry['quantity'];
                $unitCost = (int) ($entry['unit_cost_cents'] ?? $item->unit_cost_cents);

                InventoryMovement::create([
                    'inventory_item_id' => $item->id,
                    'user_id' => $user->id,
                    'type' => InventoryMovementType::Purchase->value,
                    'quantity' => $quantity,
                    'unit_cost_cents' => $unitCost,
                    'total_cents' => $quantity * $unitCost,
                    'supplier' => $data['supplier'] ?? null,
                    'reference' => $data['reference'] ?? null,
                    'notes' => $data['notes'] ?? 'Ingreso de stock desde POS',
                    'occurred_at' => now(),
                ]);

                $item->update([
                    'stock' => $item->stock + $quantity,
                    'unit_cost_cents' => $unitCost,
                    'supplier' => $data['supplier'] ?? $item->supplier,
                ]);

                $totalUnits += $quantity;
            }
        });

        AuditLogger::log('pos.stock_entry', null, [
            'products' => count($data['entries']),
            'units' => $totalUnits,
            'supplier' => $data['supplier'] ?? null,
            'reference' => $data['reference'] ?? null,
        ], TenantContext::get());

        return back()->with('success', "Ingreso registrado: {$totalUnits} unidades en ".count($data['entries']).' producto(s).');
    }

    public function storeProduct(Request $request): RedirectResponse
    {
        abort_unless($request->user()->role->canManageBilling(), 403);

        $tenantId = TenantContext::id();

        $data = $request->validate([
            'name' => [
                'required',
                'string',
                'max:120',
                Rule::unique('inventory_items', 'name')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->whereNull('deleted_at')),
            ],
            'category' => ['required', 'string', 'max:60'],
            'sku' => ['nullable', 'string', 'max:40'],
            'stock' => ['required', 'integer', 'min:0', 'max:100000'],
            'min_stock' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'sale_price_cents' => ['required', 'integer', 'min:1', 'max:100000000'],
            'unit_cost_cents' => ['nullable', 'integer', 'min:0', 'max:100000000'],
        ]);

        $item = InventoryItem::create([
            'name' => $data['name'],
            'category' => $data['category'],
            'sku' => $data['sku'] ?? null,
            'unit' => 'unidad',
            'stock' => $data['stock'],
            'min_stock' => $data['min_stock'] ?? 5,
            'unit_cost_cents' => $data['unit_cost_cents'] ?? 0,
            'sale_price_cents' => $data['sale_price_cents'],
            'is_active' => true,
            'is_sellable' => true,
        ]);

        AuditLogger::log('pos.product_created', $item, [
            'name' => $item->name,
            'sale_price_cents' => $item->sale_price_cents,
            'stock' => $item->stock,
        ], TenantContext::get());

        return back()->with('success', "Producto {$item->name} agregado al punto de venta.");
    }

    public function updateProduct(Request $request, InventoryItem $item): RedirectResponse
    {
        abort_unless($request->user()->role->canManageBilling(), 403);

        $tenantId = TenantContext::id();

        $data = $request->validate([
            'name' => [
                'required',
                'string',
                'max:120',
                Rule::unique('inventory_items', 'name')
                    ->ignore($item->id)
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->whereNull('deleted_at')),
            ],
            'category' => ['required', 'string', 'max:60'],
            'stock' => ['required', 'integer', 'min:0', 'max:100000'],
            'sale_price_cents' => ['required', 'integer', 'min:1', 'max:100000000'],
        ]);

        $item->update([
            'name' => $data['name'],
            'category' => $data['category'],
            'stock' => $data['stock'],
            'sale_price_cents' => $data['sale_price_cents'],
            'is_sellable' => true,
        ]);

        AuditLogger::log('pos.product_updated', $item, [
            'name' => $item->name,
            'sale_price_cents' => $item->sale_price_cents,
            'stock' => $item->stock,
        ], TenantContext::get());

        return back()->with('success', "Producto {$item->name} actualizado.");
    }

    public function storeSale(Request $request): RedirectResponse
    {
        $this->authorize('create', Invoice::class);

        $tenantId = TenantContext::id();

        $rules = [
            'member_id' => [
                'nullable',
                Rule::exists('members', 'id')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->whereNull('deleted_at')),
            ],
            'items' => ['required', 'array', 'min:1', 'max:30'],
            'items.*.inventory_item_id' => [
                'nullable',
                Rule::exists('inventory_items', 'id')
                    ->where(fn ($query) => $query->where('tenant_id', $tenantId)->whereNull('deleted_at')),
            ],
            'items.*.product_name' => ['required_without:items.*.inventory_item_id', 'nullable', 'string', 'max:120'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:1000'],
            'items.*.unit_price_cents' => ['required_without:items.*.inventory_item_id', 'nullable', 'integer', 'min:1', 'max:100000000'],
            'reference' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];

        if (is_array($request->input('payments'))) {
            $rules['payments'] = ['required', 'array', 'min:2', 'max:5'];
            $rules['payments.*.method'] = ['required', Rule::in(PaymentMethod::values())];
            $rules['payments.*.amount_cents'] = ['required', 'integer', 'min:1', 'max:100000000'];
        } else {
            $rules['method'] = ['required', Rule::in(PaymentMethod::values())];
        }

        $data = $request->validate($rules);
        $user = $request->user();

        $sale = DB::transaction(function () use ($data, $tenantId, $user) {
            $preparedItems = [];
            $totalCents = 0;

            foreach ($data['items'] as $row) {
                $quantity = (int) $row['quantity'];

                if (! empty($row['inventory_item_id'])) {
                    $inventoryItem = InventoryItem::lockForUpdate()->findOrFail($row['inventory_item_id']);

                    if ($inventoryItem->stock < $quantity) {
                        throw ValidationException::withMessages([
                            'items' => "Stock insuficiente para {$inventoryItem->name} (disponible: {$inventoryItem->stock}).",
                        ]);
                    }

                    $unitPrice = (int) ($inventoryItem->sale_price_cents > 0
                        ? $inventoryItem->sale_price_cents
                        : ($row['unit_price_cents'] ?? 0));

                    if ($unitPrice <= 0) {
                        throw ValidationException::withMessages([
                            'items' => "Define un precio de venta para {$inventoryItem->name} antes de venderlo.",
                        ]);
                    }

                    $subtotal = $unitPrice * $quantity;
                    $totalCents += $subtotal;

                    $preparedItems[] = [
                        'inventory_item' => $inventoryItem,
                        'product_name' => $inventoryItem->name,
                        'quantity' => $quantity,
                        'unit_price_cents' => $unitPrice,
                        'subtotal_cents' => $subtotal,
                    ];
                } else {
                    $unitPrice = (int) $row['unit_price_cents'];
                    $subtotal = $unitPrice * $quantity;
                    $totalCents += $subtotal;

                    $preparedItems[] = [
                        'inventory_item' => null,
                        'product_name' => (string) $row['product_name'],
                        'quantity' => $quantity,
                        'unit_price_cents' => $unitPrice,
                        'subtotal_cents' => $subtotal,
                    ];
                }
            }

            if (isset($data['payments'])) {
                $paidTotal = (int) collect($data['payments'])->sum('amount_cents');

                if ($paidTotal !== $totalCents) {
                    throw ValidationException::withMessages([
                        'payments' => 'La suma del pago mixto debe coincidir con el total de la venta.',
                    ]);
                }

                $paymentMethod = 'mixed';
                $breakdown = collect($data['payments'])
                    ->map(fn (array $part) => [
                        'method' => $part['method'],
                        'label' => $this->methodLabel($part['method']),
                        'amount_cents' => (int) $part['amount_cents'],
                    ])
                    ->values()
                    ->all();
                $cashCents = (int) collect($data['payments'])
                    ->where('method', PaymentMethod::Cash->value)
                    ->sum('amount_cents');
            } else {
                $paymentMethod = $data['method'];
                $breakdown = null;
                $cashCents = $paymentMethod === PaymentMethod::Cash->value ? $totalCents : 0;
            }

            $session = $cashCents > 0 ? CashSession::openOrCurrent($user) : null;

            $number = $this->nextSaleNumber($tenantId);
            $now = now();

            $sale = PosSale::create([
                'member_id' => $data['member_id'] ?? null,
                'cash_session_id' => $session?->id,
                'user_id' => $user->id,
                'number' => $number,
                'total_cents' => $totalCents,
                'payment_method' => $paymentMethod,
                'payment_breakdown' => $breakdown,
                'reference' => $data['reference'] ?? null,
                'notes' => $data['notes'] ?? null,
                'sold_at' => $now,
            ]);

            foreach ($preparedItems as $itemData) {
                $inventoryItem = $itemData['inventory_item'];

                PosSaleItem::create([
                    'pos_sale_id' => $sale->id,
                    'inventory_item_id' => $inventoryItem?->id,
                    'product_name' => $itemData['product_name'],
                    'quantity' => $itemData['quantity'],
                    'unit_price_cents' => $itemData['unit_price_cents'],
                    'subtotal_cents' => $itemData['subtotal_cents'],
                ]);

                if ($inventoryItem) {
                    $inventoryItem->decrement('stock', $itemData['quantity']);

                    InventoryMovement::create([
                        'inventory_item_id' => $inventoryItem->id,
                        'user_id' => $user->id,
                        'type' => InventoryMovementType::Consumption->value,
                        'quantity' => $itemData['quantity'],
                        'unit_cost_cents' => $inventoryItem->unit_cost_cents,
                        'total_cents' => $itemData['subtotal_cents'],
                        'reference' => $number,
                        'notes' => 'Venta POS',
                        'occurred_at' => $now,
                    ]);
                }
            }

            if ($session && $cashCents > 0) {
                CashMovement::create([
                    'cash_session_id' => $session->id,
                    'type' => CashMovementType::Income->value,
                    'method' => PaymentMethod::Cash->value,
                    'concept' => "Venta POS {$number}",
                    'amount_cents' => $cashCents,
                    'created_by' => $user->id,
                ]);
            }

            return $sale;
        });

        AuditLogger::log('pos.sale_created', $sale, [
            'number' => $sale->number,
            'total_cents' => $sale->total_cents,
            'payment_method' => $sale->payment_method,
        ], TenantContext::get());

        return back()
            ->with('success', "Venta {$sale->number} registrada correctamente.")
            ->with('pos_sale_id', $sale->id);
    }

    private function nextSaleNumber(string $tenantId): string
    {
        $last = PosSale::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->pluck('number')
            ->map(fn (string $number) => (int) substr($number, strrpos($number, '-') + 1))
            ->max() ?? 0;

        return 'VTA-'.now()->format('Y').'-'.str_pad((string) ($last + 1), 5, '0', STR_PAD_LEFT);
    }

    private function methodLabel(string $method): string
    {
        if ($method === 'mixed') {
            return 'Mixto';
        }

        return PaymentMethod::tryFrom($method)?->label() ?? ucfirst($method);
    }
}
