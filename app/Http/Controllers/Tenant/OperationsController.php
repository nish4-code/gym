<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\ChecklistFrequency;
use App\Enums\ChecklistRunStatus;
use App\Enums\IncidentPriority;
use App\Enums\IncidentStatus;
use App\Enums\InventoryMovementType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\StoreChecklistTemplateRequest;
use App\Http\Requests\Tenant\StoreIncidentRequest;
use App\Http\Requests\Tenant\StoreInventoryItemRequest;
use App\Http\Requests\Tenant\StoreInventoryMovementRequest;
use App\Http\Requests\Tenant\UpdateChecklistTemplateRequest;
use App\Http\Requests\Tenant\UpdateIncidentRequest;
use App\Http\Requests\Tenant\UpdateInventoryItemRequest;
use App\Models\ChecklistRun;
use App\Models\ChecklistRunItem;
use App\Models\ChecklistTemplate;
use App\Models\ChecklistTemplateItem;
use App\Models\Incident;
use App\Models\InventoryItem;
use App\Models\InventoryMovement;
use App\Models\User;
use App\Support\AuditLogger;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class OperationsController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Incident::class);
        $this->authorize('viewAny', InventoryItem::class);
        $this->authorize('viewAny', ChecklistTemplate::class);

        $incidents = Incident::query()
            ->with(['reporter', 'assignee'])
            ->latest()
            ->get()
            ->map(fn (Incident $incident) => $this->incidentSummary($incident));

        $items = InventoryItem::query()
            ->orderBy('name')
            ->get()
            ->map(fn (InventoryItem $item) => $this->itemSummary($item));

        $movements = InventoryMovement::query()
            ->with(['item', 'user'])
            ->latest('occurred_at')
            ->take(12)
            ->get()
            ->map(fn (InventoryMovement $movement) => [
                'id' => $movement->id,
                'item' => $movement->item?->name,
                'unit' => $movement->item?->unit,
                'type' => $movement->type->value,
                'type_label' => $movement->type->label(),
                'quantity' => $movement->quantity,
                'total_cents' => $movement->total_cents,
                'user' => $movement->user?->name,
                'occurred_at' => $movement->occurred_at->toIso8601String(),
            ]);

        $templates = ChecklistTemplate::query()
            ->withCount('items')
            ->orderBy('name')
            ->get()
            ->map(fn (ChecklistTemplate $template) => [
                'id' => $template->id,
                'name' => $template->name,
                'description' => $template->description,
                'frequency' => $template->frequency->value,
                'frequency_label' => $template->frequency->label(),
                'is_active' => $template->is_active,
                'items_count' => $template->items_count,
                'items' => $template->items()->get()->map(fn (ChecklistTemplateItem $item) => [
                    'id' => $item->id,
                    'label' => $item->label,
                ])->all(),
            ]);

        $runs = ChecklistRun::query()
            ->with(['template', 'items', 'completedBy'])
            ->whereDate('started_at', now()->toDateString())
            ->latest('started_at')
            ->get()
            ->map(fn (ChecklistRun $run) => [
                'id' => $run->id,
                'template' => $run->template?->name,
                'status' => $run->status->value,
                'status_label' => $run->status->label(),
                'started_at' => $run->started_at->toIso8601String(),
                'completed_at' => $run->completed_at?->toIso8601String(),
                'completed_by' => $run->completedBy?->name,
                'notes' => $run->notes,
                'done_count' => $run->doneCount(),
                'items_count' => $run->items->count(),
                'items' => $run->items->map(fn (ChecklistRunItem $item) => [
                    'id' => $item->id,
                    'label' => $item->label,
                    'is_done' => $item->is_done,
                ])->all(),
            ]);

        $staff = User::query()
            ->whereIn('role', ['admin', 'manager', 'reception', 'trainer'])
            ->orderBy('name')
            ->get()
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'role_label' => $user->role->label(),
            ]);

        $lowStock = $items->filter(fn (array $item) => $item['low_stock']);

        return Inertia::render('tenant/operations/index', [
            'incidents' => $incidents,
            'items' => $items,
            'movements' => $movements,
            'templates' => $templates,
            'runs' => $runs,
            'staff' => $staff,
            'stats' => [
                'open_incidents' => $incidents->whereIn('status', ['open', 'in_progress'])->count(),
                'critical_incidents' => $incidents->where('priority', 'critical')->where('status', '!=', 'resolved')->count(),
                'resolved_incidents' => $incidents->where('status', 'resolved')->count(),
                'inventory_items' => $items->count(),
                'low_stock' => $lowStock->count(),
                'stock_value_cents' => (int) $items->sum(fn (array $item) => $item['stock'] * $item['unit_cost_cents']),
                'purchase_cents' => (int) InventoryMovement::query()
                    ->where('type', InventoryMovementType::Purchase->value)
                    ->where('occurred_at', '>=', now()->startOfMonth())
                    ->sum('total_cents'),
                'pending_checklists' => $runs->where('status', 'pending')->count(),
                'completed_checklists' => $runs->where('status', 'completed')->count(),
            ],
            'options' => [
                'priorities' => array_map(fn (IncidentPriority $priority) => [
                    'value' => $priority->value,
                    'label' => $priority->label(),
                ], IncidentPriority::cases()),
                'incident_statuses' => array_map(fn (IncidentStatus $status) => [
                    'value' => $status->value,
                    'label' => $status->label(),
                ], IncidentStatus::cases()),
                'movement_types' => array_map(fn (InventoryMovementType $type) => [
                    'value' => $type->value,
                    'label' => $type->label(),
                ], InventoryMovementType::cases()),
                'frequencies' => array_map(fn (ChecklistFrequency $frequency) => [
                    'value' => $frequency->value,
                    'label' => $frequency->label(),
                ], ChecklistFrequency::cases()),
            ],
            'can' => [
                'manage_incidents' => $request->user()->role->canManageIncidents(),
                'manage_inventory' => $request->user()->role->canManageInventory(),
                'manage_checklists' => $request->user()->role->canManageChecklists(),
            ],
        ]);
    }

    public function storeIncident(StoreIncidentRequest $request): RedirectResponse
    {
        $data = $request->validated();

        $incident = Incident::create([
            'reported_by' => $request->user()->id,
            'assigned_to' => $data['assigned_to'] ?? null,
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'location' => $data['location'] ?? null,
            'priority' => $data['priority'],
            'status' => IncidentStatus::Open->value,
        ]);

        AuditLogger::log('incident.created', $incident, [
            'title' => $incident->title,
            'priority' => $incident->priority->value,
        ], TenantContext::get());

        return back()->with('success', 'Incidencia registrada.');
    }

    public function updateIncident(UpdateIncidentRequest $request, Incident $incident): RedirectResponse
    {
        $data = $request->validated();
        $status = IncidentStatus::from($data['status']);
        $resolved = $status === IncidentStatus::Resolved;

        $incident->update([
            'priority' => $data['priority'],
            'status' => $status->value,
            'assigned_to' => $data['assigned_to'] ?? null,
            'resolution' => $resolved ? ($data['resolution'] ?? null) : null,
            'resolved_at' => $resolved ? ($incident->resolved_at ?? now()) : null,
        ]);

        AuditLogger::log('incident.updated', $incident, [
            'status' => $incident->status->value,
            'priority' => $incident->priority->value,
        ], TenantContext::get());

        return back()->with('success', 'Incidencia actualizada.');
    }

    public function destroyIncident(Incident $incident): RedirectResponse
    {
        $this->authorize('delete', $incident);

        AuditLogger::log('incident.deleted', $incident, [
            'title' => $incident->title,
        ], TenantContext::get());

        $incident->delete();

        return back()->with('success', 'Incidencia eliminada.');
    }

    public function storeItem(StoreInventoryItemRequest $request): RedirectResponse
    {
        $data = $request->validated();

        $item = InventoryItem::create([
            'name' => $data['name'],
            'sku' => $data['sku'] ?? null,
            'category' => $data['category'] ?? null,
            'unit' => $data['unit'],
            'stock' => $data['stock'],
            'min_stock' => $data['min_stock'],
            'unit_cost_cents' => $data['unit_cost_cents'],
            'supplier' => $data['supplier'] ?? null,
            'is_active' => $data['is_active'] ?? true,
        ]);

        if ($item->stock > 0) {
            InventoryMovement::create([
                'inventory_item_id' => $item->id,
                'user_id' => $request->user()->id,
                'type' => InventoryMovementType::Adjustment->value,
                'quantity' => $item->stock,
                'unit_cost_cents' => $item->unit_cost_cents,
                'total_cents' => 0,
                'reference' => 'Stock inicial',
                'occurred_at' => now(),
            ]);
        }

        AuditLogger::log('inventory.item_created', $item, [
            'name' => $item->name,
            'stock' => $item->stock,
        ], TenantContext::get());

        return back()->with('success', 'Articulo creado.');
    }

    public function updateItem(UpdateInventoryItemRequest $request, InventoryItem $item): RedirectResponse
    {
        $data = $request->validated();

        $item->update([
            'name' => $data['name'],
            'sku' => $data['sku'] ?? null,
            'category' => $data['category'] ?? null,
            'unit' => $data['unit'],
            'min_stock' => $data['min_stock'],
            'unit_cost_cents' => $data['unit_cost_cents'],
            'supplier' => $data['supplier'] ?? null,
            'is_active' => $data['is_active'] ?? $item->is_active,
        ]);

        AuditLogger::log('inventory.item_updated', $item, [
            'name' => $item->name,
        ], TenantContext::get());

        return back()->with('success', 'Articulo actualizado.');
    }

    public function destroyItem(InventoryItem $item): RedirectResponse
    {
        $this->authorize('delete', $item);

        AuditLogger::log('inventory.item_deleted', $item, [
            'name' => $item->name,
        ], TenantContext::get());

        $item->delete();

        return back()->with('success', 'Articulo eliminado.');
    }

    public function storeMovement(StoreInventoryMovementRequest $request, InventoryItem $item): RedirectResponse
    {
        $data = $request->validated();
        $type = InventoryMovementType::from($data['type']);
        $quantity = (int) $data['quantity'];
        $delta = match ($type) {
            InventoryMovementType::Purchase => abs($quantity),
            InventoryMovementType::Consumption, InventoryMovementType::Loss => -abs($quantity),
            InventoryMovementType::Adjustment => $quantity,
        };

        if ($item->stock + $delta < 0) {
            throw ValidationException::withMessages([
                'quantity' => 'Stock insuficiente. Disponible: '.$item->stock.' '.$item->unit.'.',
            ]);
        }

        $unitCost = (int) ($data['unit_cost_cents'] ?? $item->unit_cost_cents);

        DB::transaction(function () use ($item, $request, $type, $delta, $unitCost, $data) {
            InventoryMovement::create([
                'inventory_item_id' => $item->id,
                'user_id' => $request->user()->id,
                'type' => $type->value,
                'quantity' => $delta,
                'unit_cost_cents' => $unitCost,
                'total_cents' => $type === InventoryMovementType::Purchase ? abs($delta) * $unitCost : 0,
                'supplier' => $data['supplier'] ?? null,
                'reference' => $data['reference'] ?? null,
                'notes' => $data['notes'] ?? null,
                'occurred_at' => now(),
            ]);

            $item->update([
                'stock' => $item->stock + $delta,
                'unit_cost_cents' => $type === InventoryMovementType::Purchase ? $unitCost : $item->unit_cost_cents,
            ]);
        });

        AuditLogger::log('inventory.movement_created', $item, [
            'type' => $type->value,
            'quantity' => $delta,
            'stock' => $item->fresh()->stock,
        ], TenantContext::get());

        return back()->with('success', 'Movimiento registrado.');
    }

    public function storeChecklist(StoreChecklistTemplateRequest $request): RedirectResponse
    {
        $data = $request->validated();

        $template = DB::transaction(function () use ($data) {
            $template = ChecklistTemplate::create([
                'name' => $data['name'],
                'description' => $data['description'] ?? null,
                'frequency' => $data['frequency'],
                'is_active' => $data['is_active'] ?? true,
            ]);

            foreach (array_values($data['items']) as $position => $item) {
                ChecklistTemplateItem::create([
                    'checklist_template_id' => $template->id,
                    'label' => $item['label'],
                    'position' => $position,
                ]);
            }

            return $template;
        });

        AuditLogger::log('checklist.created', $template, [
            'name' => $template->name,
            'items' => count($data['items']),
        ], TenantContext::get());

        return back()->with('success', 'Checklist creado.');
    }

    public function updateChecklist(UpdateChecklistTemplateRequest $request, ChecklistTemplate $checklist): RedirectResponse
    {
        $data = $request->validated();

        DB::transaction(function () use ($checklist, $data) {
            $checklist->update([
                'name' => $data['name'],
                'description' => $data['description'] ?? null,
                'frequency' => $data['frequency'],
                'is_active' => $data['is_active'] ?? $checklist->is_active,
            ]);

            $checklist->items()->delete();

            foreach (array_values($data['items']) as $position => $item) {
                ChecklistTemplateItem::create([
                    'checklist_template_id' => $checklist->id,
                    'label' => $item['label'],
                    'position' => $position,
                ]);
            }
        });

        AuditLogger::log('checklist.updated', $checklist, [
            'name' => $checklist->name,
        ], TenantContext::get());

        return back()->with('success', 'Checklist actualizado.');
    }

    public function destroyChecklist(ChecklistTemplate $checklist): RedirectResponse
    {
        $this->authorize('delete', $checklist);

        AuditLogger::log('checklist.deleted', $checklist, [
            'name' => $checklist->name,
        ], TenantContext::get());

        $checklist->delete();

        return back()->with('success', 'Checklist eliminado.');
    }

    public function startChecklist(Request $request, ChecklistTemplate $checklist): RedirectResponse
    {
        $this->authorize('view', $checklist);

        if (! $checklist->is_active) {
            return back()->with('error', 'El checklist esta inactivo.');
        }

        $hasPending = ChecklistRun::query()
            ->where('checklist_template_id', $checklist->id)
            ->where('status', ChecklistRunStatus::Pending->value)
            ->whereDate('started_at', now()->toDateString())
            ->exists();

        if ($hasPending) {
            return back()->with('error', 'Ya hay una ejecucion pendiente hoy para este checklist.');
        }

        $items = $checklist->items()->get();

        if ($items->isEmpty()) {
            return back()->with('error', 'El checklist no tiene tareas configuradas.');
        }

        $run = DB::transaction(function () use ($checklist, $items) {
            $run = ChecklistRun::create([
                'checklist_template_id' => $checklist->id,
                'status' => ChecklistRunStatus::Pending->value,
                'started_at' => now(),
            ]);

            foreach ($items as $item) {
                ChecklistRunItem::create([
                    'checklist_run_id' => $run->id,
                    'label' => $item->label,
                    'is_done' => false,
                    'position' => $item->position,
                ]);
            }

            return $run;
        });

        AuditLogger::log('checklist.started', $run, [
            'checklist' => $checklist->name,
        ], TenantContext::get());

        return back()->with('success', 'Ejecucion de checklist iniciada.');
    }

    public function toggleChecklistItem(Request $request, ChecklistRun $run, ChecklistRunItem $item): RedirectResponse
    {
        $this->authorize('update', $run);

        if ($item->checklist_run_id !== $run->id) {
            abort(404);
        }

        if ($run->isCompleted()) {
            return back()->with('error', 'La ejecucion ya esta completada.');
        }

        $item->update(['is_done' => ! $item->is_done]);

        return back()->with('success', 'Tarea actualizada.');
    }

    public function completeChecklist(Request $request, ChecklistRun $run): RedirectResponse
    {
        $this->authorize('update', $run);

        if ($run->isCompleted()) {
            return back()->with('error', 'La ejecucion ya esta completada.');
        }

        $run->load('items');

        if ($run->doneCount() < $run->items->count()) {
            return back()->with('error', 'Completa todas las tareas antes de cerrar el checklist.');
        }

        $run->update([
            'status' => ChecklistRunStatus::Completed->value,
            'completed_by' => $request->user()->id,
            'completed_at' => now(),
            'notes' => $request->string('notes')->toString() ?: null,
        ]);

        AuditLogger::log('checklist.completed', $run, [
            'template' => $run->template?->name,
            'items' => $run->items->count(),
        ], TenantContext::get());

        return back()->with('success', 'Checklist completado.');
    }

    private function incidentSummary(Incident $incident): array
    {
        return [
            'id' => $incident->id,
            'title' => $incident->title,
            'description' => $incident->description,
            'location' => $incident->location,
            'priority' => $incident->priority->value,
            'priority_label' => $incident->priority->label(),
            'status' => $incident->status->value,
            'status_label' => $incident->status->label(),
            'resolution' => $incident->resolution,
            'resolved_at' => $incident->resolved_at?->toIso8601String(),
            'created_at' => $incident->created_at->toIso8601String(),
            'reporter' => $incident->reporter?->name,
            'assignee' => $incident->assignee ? [
                'id' => $incident->assignee->id,
                'name' => $incident->assignee->name,
            ] : null,
        ];
    }

    private function itemSummary(InventoryItem $item): array
    {
        return [
            'id' => $item->id,
            'name' => $item->name,
            'sku' => $item->sku,
            'category' => $item->category,
            'unit' => $item->unit,
            'stock' => $item->stock,
            'min_stock' => $item->min_stock,
            'unit_cost_cents' => $item->unit_cost_cents,
            'supplier' => $item->supplier,
            'is_active' => $item->is_active,
            'low_stock' => $item->isLowStock(),
        ];
    }
}
