import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import {
    AlertTriangle,
    ArrowUpRight,
    Boxes,
    Check,
    ClipboardCheck,
    ClipboardList,
    Package,
    Pencil,
    Plus,
    RefreshCw,
    ShieldAlert,
    Trash2,
    X,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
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
import { cn } from '@/lib/utils';

function priorityVariant(priority) {
    return {
        critical: 'destructive',
        high: 'warning',
        medium: 'secondary',
        low: 'outline',
    }[priority] ?? 'outline';
}

function statusVariant(status) {
    return {
        open: 'warning',
        in_progress: 'secondary',
        resolved: 'success',
    }[status] ?? 'outline';
}

function movementVariant(type) {
    return type === 'purchase'
        ? 'success'
        : type === 'loss'
          ? 'destructive'
          : type === 'adjustment'
            ? 'secondary'
            : 'outline';
}

function ErrorText({ children }) {
    if (!children) {
        return null;
    }

    return <p className="text-xs text-destructive">{children}</p>;
}

function TabButton({ active, onClick, icon: Icon, label, count }) {
    return (
        <Button type="button" variant={active ? 'default' : 'outline'} size="sm" onClick={onClick} className="gap-2">
            <Icon className="size-3.5" />
            {label}
            {typeof count === 'number' && (
                <span className={cn('rounded px-1.5 text-[10px]', active ? 'bg-primary-foreground/20' : 'bg-muted')}>
                    {count}
                </span>
            )}
        </Button>
    );
}

function Panel({ title, description, action, children, className }) {
    return (
        <div className={cn('overflow-hidden rounded-xl border bg-card', className)}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
                <div>
                    <p className="text-sm font-semibold">{title}</p>
                    {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
                </div>
                {action}
            </div>
            <div className="p-4">{children}</div>
        </div>
    );
}

export default function OperationsIndex({ incidents, items, movements, templates, runs, staff, stats, options, can }) {
    const [tab, setTab] = useState('incidents');
    const [deleteKey, setDeleteKey] = useState(null);

    const [incidentOpen, setIncidentOpen] = useState(false);
    const [editingIncident, setEditingIncident] = useState(null);
    const incidentForm = useForm({
        title: '',
        description: '',
        location: '',
        priority: 'medium',
        assigned_to: '',
    });
    const incidentEditForm = useForm({
        priority: 'medium',
        status: 'open',
        assigned_to: '',
        resolution: '',
    });

    const [itemOpen, setItemOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const itemForm = useForm({
        name: '',
        sku: '',
        category: '',
        unit: 'unidad',
        stock: 0,
        min_stock: 0,
        unit_cost_cents: 0,
        supplier: '',
        is_active: true,
    });

    const [movementOpen, setMovementOpen] = useState(false);
    const movementForm = useForm({
        item_id: items[0]?.id ?? '',
        type: 'purchase',
        quantity: 1,
        unit_cost_cents: 0,
        supplier: '',
        reference: '',
        notes: '',
    });

    const [checklistOpen, setChecklistOpen] = useState(false);
    const [editingChecklist, setEditingChecklist] = useState(null);
    const checklistForm = useForm({
        name: '',
        description: '',
        frequency: 'daily',
        is_active: true,
        items: [{ label: '' }],
    });

    const openIncidentCreate = () => {
        incidentForm.reset();
        incidentForm.clearErrors();
        setIncidentOpen(true);
    };

    const submitIncident = (event) => {
        event.preventDefault();
        incidentForm.post('/app/operations/incidents', {
            preserveScroll: true,
            onSuccess: () => {
                incidentForm.reset();
                setIncidentOpen(false);
            },
        });
    };

    const openIncidentEdit = (incident) => {
        setEditingIncident(incident);
        incidentEditForm.setData({
            priority: incident.priority,
            status: incident.status,
            assigned_to: incident.assignee?.id ?? '',
            resolution: incident.resolution ?? '',
        });
        incidentEditForm.clearErrors();
    };

    const submitIncidentEdit = (event) => {
        event.preventDefault();
        incidentEditForm.patch(`/app/operations/incidents/${editingIncident.id}`, {
            preserveScroll: true,
            onSuccess: () => setEditingIncident(null),
        });
    };

    const removeIncident = (id) => {
        router.delete(`/app/operations/incidents/${id}`, {
            preserveScroll: true,
            onFinish: () => setDeleteKey(null),
        });
    };

    const openItemCreate = () => {
        setEditingItem(null);
        itemForm.setData({
            name: '',
            sku: '',
            category: '',
            unit: 'unidad',
            stock: 0,
            min_stock: 0,
            unit_cost_cents: 0,
            supplier: '',
            is_active: true,
        });
        itemForm.clearErrors();
        setItemOpen(true);
    };

    const openItemEdit = (item) => {
        setEditingItem(item);
        itemForm.setData({
            name: item.name,
            sku: item.sku ?? '',
            category: item.category ?? '',
            unit: item.unit,
            stock: item.stock,
            min_stock: item.min_stock,
            unit_cost_cents: item.unit_cost_cents,
            supplier: item.supplier ?? '',
            is_active: item.is_active,
        });
        itemForm.clearErrors();
        setItemOpen(true);
    };

    const submitItem = (event) => {
        event.preventDefault();
        const configuration = {
            preserveScroll: true,
            onSuccess: () => {
                setItemOpen(false);
                setEditingItem(null);
            },
        };

        if (editingItem) {
            itemForm.patch(`/app/operations/inventory/${editingItem.id}`, configuration);
        } else {
            itemForm.post('/app/operations/inventory', configuration);
        }
    };

    const removeItem = (id) => {
        router.delete(`/app/operations/inventory/${id}`, {
            preserveScroll: true,
            onFinish: () => setDeleteKey(null),
        });
    };

    const openMovement = (itemId) => {
        movementForm.setData({
            item_id: itemId ?? items[0]?.id ?? '',
            type: 'purchase',
            quantity: 1,
            unit_cost_cents: 0,
            supplier: '',
            reference: '',
            notes: '',
        });
        movementForm.clearErrors();
        setMovementOpen(true);
    };

    const submitMovement = (event) => {
        event.preventDefault();

        if (!movementForm.data.item_id) {
            return;
        }

        movementForm.post(`/app/operations/inventory/${movementForm.data.item_id}/movements`, {
            preserveScroll: true,
            onSuccess: () => setMovementOpen(false),
        });
    };

    const openChecklistCreate = () => {
        setEditingChecklist(null);
        checklistForm.setData({
            name: '',
            description: '',
            frequency: 'daily',
            is_active: true,
            items: [{ label: '' }],
        });
        checklistForm.clearErrors();
        setChecklistOpen(true);
    };

    const openChecklistEdit = (template) => {
        setEditingChecklist(template);
        checklistForm.setData({
            name: template.name,
            description: template.description ?? '',
            frequency: template.frequency,
            is_active: template.is_active,
            items: template.items.length > 0 ? template.items.map((item) => ({ label: item.label })) : [{ label: '' }],
        });
        checklistForm.clearErrors();
        setChecklistOpen(true);
    };

    const setChecklistItem = (index, value) => {
        checklistForm.setData(
            'items',
            checklistForm.data.items.map((item, position) => (position === index ? { label: value } : item)),
        );
    };

    const addChecklistItem = () => {
        checklistForm.setData('items', [...checklistForm.data.items, { label: '' }]);
    };

    const removeChecklistItem = (index) => {
        if (checklistForm.data.items.length === 1) {
            return;
        }

        checklistForm.setData(
            'items',
            checklistForm.data.items.filter((_, position) => position !== index),
        );
    };

    const submitChecklist = (event) => {
        event.preventDefault();
        const configuration = {
            preserveScroll: true,
            onSuccess: () => {
                setChecklistOpen(false);
                setEditingChecklist(null);
            },
        };

        if (editingChecklist) {
            checklistForm.patch(`/app/operations/checklists/${editingChecklist.id}`, configuration);
        } else {
            checklistForm.post('/app/operations/checklists', configuration);
        }
    };

    const removeChecklist = (id) => {
        router.delete(`/app/operations/checklists/${id}`, {
            preserveScroll: true,
            onFinish: () => setDeleteKey(null),
        });
    };

    const startChecklist = (id) => {
        router.post(`/app/operations/checklists/${id}/runs`, {}, { preserveScroll: true });
    };

    const toggleRunItem = (run, item) => {
        router.patch(`/app/operations/runs/${run.id}/items/${item.id}`, {}, { preserveScroll: true });
    };

    const completeRun = (run) => {
        router.post(`/app/operations/runs/${run.id}/complete`, {}, { preserveScroll: true });
    };

    const primaryAction = {
        incidents: can.manage_incidents
            ? { label: 'Nueva incidencia', icon: Plus, onClick: openIncidentCreate }
            : null,
        inventory: can.manage_inventory ? { label: 'Nuevo articulo', icon: Plus, onClick: openItemCreate } : null,
        checklists: can.manage_checklists ? { label: 'Nuevo checklist', icon: Plus, onClick: openChecklistCreate } : null,
    }[tab];

    const PrimaryIcon = primaryAction?.icon;

    return (
        <TenantLayout>
            <Head title="Operación diaria" />

            <PageHeader
                icon={ClipboardCheck}
                eyebrow="Operación diaria"
                title="Incidencias, inventario y checklists"
                description="Registra incidencias, controla el stock y ejecuta las rutinas de apertura y cierre desde un solo lugar."
                meta={
                    <Badge variant="outline" className="gap-1.5">
                        <RefreshCw className="size-3" />
                        Actualizado {formatDateTime(new Date().toISOString())}
                    </Badge>
                }
                actions={
                    primaryAction && (
                        <Button onClick={primaryAction.onClick}>
                            <PrimaryIcon className="size-4" />
                            {primaryAction.label}
                        </Button>
                    )
                }
            />

            <MetricStrip
                className="mt-6"
                items={[
                    {
                        icon: AlertTriangle,
                        label: 'Incidencias abiertas',
                        value: stats.open_incidents,
                        detail: `${stats.critical_incidents} criticas sin resolver`,
                        tone: stats.critical_incidents > 0 ? 'danger' : 'warning',
                    },
                    {
                        icon: Package,
                        label: 'Articulos',
                        value: stats.inventory_items,
                        detail: `${stats.low_stock} bajo mínimo`,
                        tone: stats.low_stock > 0 ? 'warning' : 'primary',
                    },
                    {
                        icon: Boxes,
                        label: 'Valor del stock',
                        value: formatCurrency(stats.stock_value_cents),
                        detail: `${formatCurrency(stats.purchase_cents)} en compras del mes`,
                        tone: 'success',
                    },
                    {
                        icon: ClipboardList,
                        label: 'Checklists hoy',
                        value: stats.completed_checklists,
                        detail: `${stats.pending_checklists} pendientes de cerrar`,
                        tone: stats.pending_checklists > 0 ? 'warning' : 'success',
                    },
                ]}
            />

            <div className="mt-6 flex flex-wrap items-center gap-2">
                <TabButton
                    active={tab === 'incidents'}
                    onClick={() => setTab('incidents')}
                    icon={AlertTriangle}
                    label="Incidencias"
                    count={incidents.length}
                />
                <TabButton
                    active={tab === 'inventory'}
                    onClick={() => setTab('inventory')}
                    icon={Package}
                    label="Inventario"
                    count={items.length}
                />
                <TabButton
                    active={tab === 'checklists'}
                    onClick={() => setTab('checklists')}
                    icon={ClipboardCheck}
                    label="Checklists"
                    count={templates.length}
                />
            </div>

            {tab === 'incidents' && (
                <div className="mt-4 grid gap-4 xl:grid-cols-3">
                    <Panel
                        className="xl:col-span-2"
                        title="Incidencias"
                        description="Problemas reportados por el equipo del gimnasio."
                    >
                        {incidents.length === 0 ? (
                            <EmptyState
                                icon={AlertTriangle}
                                title="Sin incidencias registradas"
                                description="Reporta cualquier problema del gimnasio para darle seguimiento."
                                action={
                                    can.manage_incidents && (
                                        <Button size="sm" onClick={openIncidentCreate}>
                                            <Plus className="size-4" />
                                            Nueva incidencia
                                        </Button>
                                    )
                                }
                            />
                        ) : (
                            <div className="divide-y">
                                {incidents.map((incident) => (
                                    <div key={incident.id} className="py-4 first:pt-0 last:pb-0">
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <p className="font-medium">{incident.title}</p>
                                                    <Badge variant={priorityVariant(incident.priority)}>
                                                        {incident.priority_label}
                                                    </Badge>
                                                    <Badge variant={statusVariant(incident.status)}>
                                                        {incident.status_label}
                                                    </Badge>
                                                </div>
                                                <p className="mt-1 text-xs text-muted-foreground">
                                                    {incident.location || 'Sin ubicación'} · reportada por{' '}
                                                    {incident.reporter ?? 'sistema'} ·{' '}
                                                    {formatDateTime(incident.created_at)}
                                                </p>
                                                {incident.description && (
                                                    <p className="mt-2 text-sm text-muted-foreground">
                                                        {incident.description}
                                                    </p>
                                                )}
                                                {incident.assignee && (
                                                    <p className="mt-2 text-xs text-muted-foreground">
                                                        Asignada a {incident.assignee.name}
                                                    </p>
                                                )}
                                                {incident.resolution && (
                                                    <p className="mt-2 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                                                        Resolución: {incident.resolution}
                                                    </p>
                                                )}
                                            </div>
                                            {can.manage_incidents && (
                                                <div className="flex items-center gap-2">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => openIncidentEdit(incident)}
                                                    >
                                                        <Pencil className="size-3.5" />
                                                        Gestionar
                                                    </Button>
                                                    {deleteKey === `incident-${incident.id}` ? (
                                                        <>
                                                            <Button
                                                                variant="destructive"
                                                                size="sm"
                                                                onClick={() => removeIncident(incident.id)}
                                                            >
                                                                Confirmar
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => setDeleteKey(null)}
                                                            >
                                                                Cancelar
                                                            </Button>
                                                        </>
                                                    ) : (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            aria-label={`Eliminar ${incident.title}`}
                                                            onClick={() => setDeleteKey(`incident-${incident.id}`)}
                                                        >
                                                            <Trash2 className="size-4" />
                                                        </Button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Panel>

                    <Panel title="Resumen" description="Estado general de las incidencias.">
                        <div className="space-y-3">
                            {options.incident_statuses.map((status) => {
                                const count = incidents.filter((incident) => incident.status === status.value).length;

                                return (
                                    <div
                                        key={status.value}
                                        className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                                    >
                                        <span>{status.label}</span>
                                        <Badge variant={statusVariant(status.value)}>{count}</Badge>
                                    </div>
                                );
                            })}
                            <div className="flex items-start gap-2 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
                                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-primary" />
                                <span>
                                    Las incidencias criticas aparecen en el panel principal y quedan auditadas al
                                    cambiar de estado.
                                </span>
                            </div>
                        </div>
                    </Panel>
                </div>
            )}

            {tab === 'inventory' && (
                <div className="mt-4 grid gap-4 xl:grid-cols-3">
                    <Panel
                        className="xl:col-span-2"
                        title="Inventario"
                        description="Stock actual, minimos y valor del almacen."
                        action={
                            can.manage_inventory &&
                            items.length > 0 && (
                                <Button variant="outline" size="sm" onClick={() => openMovement()}>
                                    <ArrowUpRight className="size-3.5" />
                                    Registrar movimiento
                                </Button>
                            )
                        }
                    >
                        {items.length === 0 ? (
                            <EmptyState
                                icon={Package}
                                title="Sin articulos en inventario"
                                description="Crea el primer articulo para controlar el stock."
                                action={
                                    can.manage_inventory && (
                                        <Button size="sm" onClick={openItemCreate}>
                                            <Plus className="size-4" />
                                            Nuevo articulo
                                        </Button>
                                    )
                                }
                            />
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                            <th className="pb-3 pr-4 font-medium">Articulo</th>
                                            <th className="pb-3 pr-4 font-medium">Stock</th>
                                            <th className="pb-3 pr-4 font-medium">Mínimo</th>
                                            <th className="pb-3 pr-4 font-medium">Coste</th>
                                            <th className="pb-3 pr-4 font-medium">Valor</th>
                                            <th className="pb-3 pr-4 font-medium">Estado</th>
                                            {can.manage_inventory && (
                                                <th className="pb-3 text-right font-medium">Acciones</th>
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {items.map((item) => (
                                            <tr key={item.id} className="border-b last:border-0">
                                                <td className="py-3 pr-4">
                                                    <p className="font-medium">{item.name}</p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {item.sku || 'Sin SKU'}
                                                        {item.category ? ` · ${item.category}` : ''}
                                                    </p>
                                                </td>
                                                <td className="py-3 pr-4">
                                                    {item.stock} {item.unit}
                                                </td>
                                                <td className="py-3 pr-4 text-muted-foreground">{item.min_stock}</td>
                                                <td className="py-3 pr-4 text-muted-foreground">
                                                    {formatCurrency(item.unit_cost_cents)}
                                                </td>
                                                <td className="py-3 pr-4 text-muted-foreground">
                                                    {formatCurrency(item.stock * item.unit_cost_cents)}
                                                </td>
                                                <td className="py-3 pr-4">
                                                    <Badge variant={item.low_stock ? 'warning' : 'success'}>
                                                        {item.low_stock ? 'Bajo mínimo' : 'Disponible'}
                                                    </Badge>
                                                </td>
                                                {can.manage_inventory && (
                                                    <td className="py-3">
                                                        <div className="flex items-center justify-end gap-2">
                                                            {deleteKey === `item-${item.id}` ? (
                                                                <>
                                                                    <Button
                                                                        variant="destructive"
                                                                        size="sm"
                                                                        onClick={() => removeItem(item.id)}
                                                                    >
                                                                        Confirmar
                                                                    </Button>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        onClick={() => setDeleteKey(null)}
                                                                    >
                                                                        Cancelar
                                                                    </Button>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <Button
                                                                        variant="outline"
                                                                        size="icon"
                                                                        aria-label={`Editar ${item.name}`}
                                                                        title="Editar producto"
                                                                        onClick={() => openItemEdit(item)}
                                                                    >
                                                                        <Pencil className="size-4" />
                                                                    </Button>
                                                                    <Button
                                                                        variant="outline"
                                                                        size="icon"
                                                                        aria-label={`Eliminar ${item.name}`}
                                                                        title="Eliminar producto"
                                                                        onClick={() => setDeleteKey(`item-${item.id}`)}
                                                                    >
                                                                        <Trash2 className="size-4" />
                                                                    </Button>
                                                                </>
                                                            )}
                                                        </div>
                                                    </td>
                                                )}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </Panel>

                    <Panel title="Últimos movimientos" description="Compras, consumos, perdidas y ajustes.">
                        {movements.length === 0 ? (
                            <p className="text-sm text-muted-foreground">Sin movimientos registrados.</p>
                        ) : (
                            <div className="space-y-3">
                                {movements.map((movement) => (
                                    <div key={movement.id} className="flex items-start justify-between gap-2 text-sm">
                                        <div className="min-w-0">
                                            <p className="truncate font-medium">{movement.item ?? 'Articulo'}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {movement.type_label} · {movement.user ?? 'Sistema'} ·{' '}
                                                {formatDateTime(movement.occurred_at)}
                                            </p>
                                        </div>
                                        <Badge variant={movementVariant(movement.type)}>
                                            {movement.quantity > 0 ? '+' : ''}
                                            {movement.quantity} {movement.unit}
                                        </Badge>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Panel>
                </div>
            )}

            {tab === 'checklists' && (
                <div className="mt-4 grid gap-4 xl:grid-cols-3">
                    <Panel
                        className="xl:col-span-2"
                        title="Plantillas"
                        description="Rutinas de apertura, cierre y mantenimiento."
                    >
                        {templates.length === 0 ? (
                            <EmptyState
                                icon={ClipboardCheck}
                                title="Sin checklists configurados"
                                description="Crea una rutina con las tareas de apertura o cierre."
                                action={
                                    can.manage_checklists && (
                                        <Button size="sm" onClick={openChecklistCreate}>
                                            <Plus className="size-4" />
                                            Nuevo checklist
                                        </Button>
                                    )
                                }
                            />
                        ) : (
                            <div className="grid gap-3 md:grid-cols-2">
                                {templates.map((template) => (
                                    <div key={template.id} className="rounded-lg border bg-background/60 p-4">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <p className="font-medium">{template.name}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    {template.frequency_label} · {template.items_count} tareas
                                                </p>
                                            </div>
                                            <Badge variant={template.is_active ? 'success' : 'outline'}>
                                                {template.is_active ? 'Activo' : 'Inactivo'}
                                            </Badge>
                                        </div>
                                        {template.description && (
                                            <p className="mt-2 text-xs text-muted-foreground">{template.description}</p>
                                        )}
                                        <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                                            {template.items.map((item) => (
                                                <li key={item.id} className="flex items-center gap-1.5">
                                                    <Check className="size-3 text-primary" />
                                                    {item.label}
                                                </li>
                                            ))}
                                        </ul>
                                        <div className="mt-4 flex flex-wrap items-center gap-2">
                                            <Button size="sm" onClick={() => startChecklist(template.id)}>
                                                Iniciar
                                            </Button>
                                            {can.manage_checklists && (
                                                <>
                                                    {deleteKey === `checklist-${template.id}` ? (
                                                        <>
                                                            <Button
                                                                variant="destructive"
                                                                size="sm"
                                                                onClick={() => removeChecklist(template.id)}
                                                            >
                                                                Confirmar
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => setDeleteKey(null)}
                                                            >
                                                                Cancelar
                                                            </Button>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={() => openChecklistEdit(template)}
                                                            >
                                                                <Pencil className="size-3.5" />
                                                                Editar
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                aria-label={`Eliminar ${template.name}`}
                                                                onClick={() =>
                                                                    setDeleteKey(`checklist-${template.id}`)
                                                                }
                                                            >
                                                                <Trash2 className="size-4" />
                                                            </Button>
                                                        </>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Panel>

                    <Panel title="Ejecuciones de hoy" description="Marca las tareas y cierra la rutina.">
                        {runs.length === 0 ? (
                            <p className="text-sm text-muted-foreground">Todavía no hay checklists iniciados hoy.</p>
                        ) : (
                            <div className="space-y-4">
                                {runs.map((run) => (
                                    <div key={run.id} className="rounded-lg border p-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <div>
                                                <p className="text-sm font-medium">{run.template}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    {run.done_count} de {run.items_count} tareas ·{' '}
                                                    {run.completed_by ? `cerrado por ${run.completed_by}` : 'en curso'}
                                                </p>
                                            </div>
                                            <Badge variant={run.status === 'completed' ? 'success' : 'warning'}>
                                                {run.status_label}
                                            </Badge>
                                        </div>
                                        <div className="mt-3 space-y-1.5">
                                            {run.items.map((item) => (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    disabled={run.status === 'completed'}
                                                    onClick={() => toggleRunItem(run, item)}
                                                    className={cn(
                                                        'flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left text-xs transition-colors',
                                                        item.is_done
                                                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                                            : 'hover:bg-muted',
                                                        run.status === 'completed' && 'cursor-default opacity-80',
                                                    )}
                                                >
                                                    <span
                                                        className={cn(
                                                            'flex size-4 items-center justify-center rounded border',
                                                            item.is_done
                                                                ? 'border-emerald-500 bg-emerald-500 text-white'
                                                                : 'border-muted-foreground/40',
                                                        )}
                                                    >
                                                        {item.is_done && <Check className="size-3" />}
                                                    </span>
                                                    {item.label}
                                                </button>
                                            ))}
                                        </div>
                                        {run.status !== 'completed' && (
                                            <Button
                                                size="sm"
                                                className="mt-3 w-full"
                                                onClick={() => completeRun(run)}
                                                disabled={run.done_count < run.items_count}
                                            >
                                                Cerrar checklist
                                            </Button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </Panel>
                </div>
            )}

            <Dialog open={incidentOpen} onOpenChange={setIncidentOpen}>
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Reportar incidencia</DialogTitle>
                        <DialogDescription>
                            Describe el problema y asigna un responsable para su seguimiento.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitIncident} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="incident-title">Título</Label>
                                <Input
                                    id="incident-title"
                                    value={incidentForm.data.title}
                                    onChange={(event) => incidentForm.setData('title', event.target.value)}
                                    placeholder="Maquina de remo averiada"
                                />
                                <ErrorText>{incidentForm.errors.title}</ErrorText>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="incident-location">Ubicación</Label>
                                <Input
                                    id="incident-location"
                                    value={incidentForm.data.location}
                                    onChange={(event) => incidentForm.setData('location', event.target.value)}
                                    placeholder="Sala de cardio"
                                />
                                <ErrorText>{incidentForm.errors.location}</ErrorText>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="incident-priority">Prioridad</Label>
                                <Select
                                    id="incident-priority"
                                    value={incidentForm.data.priority}
                                    onChange={(event) => incidentForm.setData('priority', event.target.value)}
                                >
                                    {options.priorities.map((priority) => (
                                        <option key={priority.value} value={priority.value}>
                                            {priority.label}
                                        </option>
                                    ))}
                                </Select>
                                <ErrorText>{incidentForm.errors.priority}</ErrorText>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="incident-assignee">Asignar a</Label>
                                <Select
                                    id="incident-assignee"
                                    value={incidentForm.data.assigned_to}
                                    onChange={(event) => incidentForm.setData('assigned_to', event.target.value)}
                                >
                                    <option value="">Sin asignar</option>
                                    {staff.map((person) => (
                                        <option key={person.id} value={person.id}>
                                            {person.name} · {person.role_label}
                                        </option>
                                    ))}
                                </Select>
                                <ErrorText>{incidentForm.errors.assigned_to}</ErrorText>
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="incident-description">Descripción</Label>
                            <Textarea
                                id="incident-description"
                                value={incidentForm.data.description}
                                onChange={(event) => incidentForm.setData('description', event.target.value)}
                                placeholder="Detalla lo ocurrido para facilitar la reparación"
                            />
                            <ErrorText>{incidentForm.errors.description}</ErrorText>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setIncidentOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={incidentForm.processing}>
                                Registrar incidencia
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={editingIncident !== null} onOpenChange={(open) => !open && setEditingIncident(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Gestionar incidencia</DialogTitle>
                        <DialogDescription>{editingIncident?.title}</DialogDescription>
                    </DialogHeader>
                    {editingIncident && (
                        <form onSubmit={submitIncidentEdit} className="space-y-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="edit-priority">Prioridad</Label>
                                    <Select
                                        id="edit-priority"
                                        value={incidentEditForm.data.priority}
                                        onChange={(event) =>
                                            incidentEditForm.setData('priority', event.target.value)
                                        }
                                    >
                                        {options.priorities.map((priority) => (
                                            <option key={priority.value} value={priority.value}>
                                                {priority.label}
                                            </option>
                                        ))}
                                    </Select>
                                    <ErrorText>{incidentEditForm.errors.priority}</ErrorText>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="edit-status">Estado</Label>
                                    <Select
                                        id="edit-status"
                                        value={incidentEditForm.data.status}
                                        onChange={(event) => incidentEditForm.setData('status', event.target.value)}
                                    >
                                        {options.incident_statuses.map((status) => (
                                            <option key={status.value} value={status.value}>
                                                {status.label}
                                            </option>
                                        ))}
                                    </Select>
                                    <ErrorText>{incidentEditForm.errors.status}</ErrorText>
                                </div>
                                <div className="space-y-2 sm:col-span-2">
                                    <Label htmlFor="edit-assignee">Asignar a</Label>
                                    <Select
                                        id="edit-assignee"
                                        value={incidentEditForm.data.assigned_to}
                                        onChange={(event) =>
                                            incidentEditForm.setData('assigned_to', event.target.value)
                                        }
                                    >
                                        <option value="">Sin asignar</option>
                                        {staff.map((person) => (
                                            <option key={person.id} value={person.id}>
                                                {person.name}
                                            </option>
                                        ))}
                                    </Select>
                                    <ErrorText>{incidentEditForm.errors.assigned_to}</ErrorText>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="edit-resolution">Resolución</Label>
                                <Textarea
                                    id="edit-resolution"
                                    value={incidentEditForm.data.resolution}
                                    onChange={(event) => incidentEditForm.setData('resolution', event.target.value)}
                                    placeholder="Obligatoria al marcar la incidencia como resuelta"
                                />
                                <ErrorText>{incidentEditForm.errors.resolution}</ErrorText>
                            </div>
                            <DialogFooter>
                                <Button type="button" variant="ghost" onClick={() => setEditingIncident(null)}>
                                    Cancelar
                                </Button>
                                <Button type="submit" disabled={incidentEditForm.processing}>
                                    Guardar cambios
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={itemOpen} onOpenChange={setItemOpen}>
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>{editingItem ? `Editar ${editingItem.name}` : 'Nuevo articulo'}</DialogTitle>
                        <DialogDescription>
                            Define los datos del articulo, su stock mínimo y su coste unitario.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitItem} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="item-name">Nombre</Label>
                                <Input
                                    id="item-name"
                                    value={itemForm.data.name}
                                    onChange={(event) => itemForm.setData('name', event.target.value)}
                                    placeholder="Toallas"
                                />
                                <ErrorText>{itemForm.errors.name}</ErrorText>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="item-sku">SKU</Label>
                                <Input
                                    id="item-sku"
                                    value={itemForm.data.sku}
                                    onChange={(event) => itemForm.setData('sku', event.target.value)}
                                    placeholder="TOW-001"
                                />
                                <ErrorText>{itemForm.errors.sku}</ErrorText>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="item-category">Categoría</Label>
                                <Input
                                    id="item-category"
                                    value={itemForm.data.category}
                                    onChange={(event) => itemForm.setData('category', event.target.value)}
                                    placeholder="Limpieza"
                                />
                                <ErrorText>{itemForm.errors.category}</ErrorText>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="item-unit">Unidad</Label>
                                <Input
                                    id="item-unit"
                                    value={itemForm.data.unit}
                                    onChange={(event) => itemForm.setData('unit', event.target.value)}
                                    placeholder="unidad"
                                />
                                <ErrorText>{itemForm.errors.unit}</ErrorText>
                            </div>
                            {!editingItem && (
                                <div className="space-y-2">
                                    <Label htmlFor="item-stock">Stock inicial</Label>
                                    <Input
                                        id="item-stock"
                                        type="number"
                                        min="0"
                                        value={itemForm.data.stock}
                                        onChange={(event) => itemForm.setData('stock', event.target.value)}
                                    />
                                    <ErrorText>{itemForm.errors.stock}</ErrorText>
                                </div>
                            )}
                            <div className="space-y-2">
                                <Label htmlFor="item-min">Stock mínimo</Label>
                                <Input
                                    id="item-min"
                                    type="number"
                                    min="0"
                                    value={itemForm.data.min_stock}
                                    onChange={(event) => itemForm.setData('min_stock', event.target.value)}
                                />
                                <ErrorText>{itemForm.errors.min_stock}</ErrorText>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="item-cost">Coste unitario (centimos)</Label>
                                <Input
                                    id="item-cost"
                                    type="number"
                                    min="0"
                                    value={itemForm.data.unit_cost_cents}
                                    onChange={(event) => itemForm.setData('unit_cost_cents', event.target.value)}
                                />
                                <ErrorText>{itemForm.errors.unit_cost_cents}</ErrorText>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="item-supplier">Proveedor</Label>
                                <Input
                                    id="item-supplier"
                                    value={itemForm.data.supplier}
                                    onChange={(event) => itemForm.setData('supplier', event.target.value)}
                                    placeholder="Proveedor habitual"
                                />
                                <ErrorText>{itemForm.errors.supplier}</ErrorText>
                            </div>
                        </div>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                className="size-4 accent-primary"
                                checked={itemForm.data.is_active}
                                onChange={(event) => itemForm.setData('is_active', event.target.checked)}
                            />
                            Articulo activo
                        </label>
                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setItemOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={itemForm.processing}>
                                {editingItem ? 'Guardar cambios' : 'Crear articulo'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={movementOpen} onOpenChange={setMovementOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Registrar movimiento</DialogTitle>
                        <DialogDescription>Compras, consumos, perdidas y ajustes de stock.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitMovement} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="movement-item">Articulo</Label>
                            <Select
                                id="movement-item"
                                value={movementForm.data.item_id}
                                onChange={(event) => movementForm.setData('item_id', event.target.value)}
                            >
                                {items.map((item) => (
                                    <option key={item.id} value={item.id}>
                                        {item.name} ({item.stock} {item.unit})
                                    </option>
                                ))}
                            </Select>
                            <ErrorText>{movementForm.errors.item_id}</ErrorText>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="movement-type">Tipo</Label>
                                <Select
                                    id="movement-type"
                                    value={movementForm.data.type}
                                    onChange={(event) => movementForm.setData('type', event.target.value)}
                                >
                                    {options.movement_types.map((type) => (
                                        <option key={type.value} value={type.value}>
                                            {type.label}
                                        </option>
                                    ))}
                                </Select>
                                <ErrorText>{movementForm.errors.type}</ErrorText>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="movement-quantity">Cantidad</Label>
                                <Input
                                    id="movement-quantity"
                                    type="number"
                                    value={movementForm.data.quantity}
                                    onChange={(event) => movementForm.setData('quantity', event.target.value)}
                                />
                                <ErrorText>{movementForm.errors.quantity}</ErrorText>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="movement-cost">Coste unidad</Label>
                                <Input
                                    id="movement-cost"
                                    type="number"
                                    min="0"
                                    value={movementForm.data.unit_cost_cents}
                                    onChange={(event) => movementForm.setData('unit_cost_cents', event.target.value)}
                                />
                                <ErrorText>{movementForm.errors.unit_cost_cents}</ErrorText>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="movement-supplier">Proveedor</Label>
                                <Input
                                    id="movement-supplier"
                                    value={movementForm.data.supplier}
                                    onChange={(event) => movementForm.setData('supplier', event.target.value)}
                                    placeholder="Opcional"
                                />
                                <ErrorText>{movementForm.errors.supplier}</ErrorText>
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="movement-reference">Referencia</Label>
                            <Input
                                id="movement-reference"
                                value={movementForm.data.reference}
                                onChange={(event) => movementForm.setData('reference', event.target.value)}
                                placeholder="Factura o albaran"
                            />
                            <ErrorText>{movementForm.errors.reference}</ErrorText>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="movement-notes">Notas</Label>
                            <Textarea
                                id="movement-notes"
                                value={movementForm.data.notes}
                                onChange={(event) => movementForm.setData('notes', event.target.value)}
                            />
                            <ErrorText>{movementForm.errors.notes}</ErrorText>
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

            <Dialog open={checklistOpen} onOpenChange={setChecklistOpen}>
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>
                            {editingChecklist ? `Editar ${editingChecklist.name}` : 'Nuevo checklist'}
                        </DialogTitle>
                        <DialogDescription>Define la frecuencia y las tareas que debe completar el equipo.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitChecklist} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="checklist-name">Nombre</Label>
                                <Input
                                    id="checklist-name"
                                    value={checklistForm.data.name}
                                    onChange={(event) => checklistForm.setData('name', event.target.value)}
                                    placeholder="Apertura del gimnasio"
                                />
                                <ErrorText>{checklistForm.errors.name}</ErrorText>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="checklist-frequency">Frecuencia</Label>
                                <Select
                                    id="checklist-frequency"
                                    value={checklistForm.data.frequency}
                                    onChange={(event) => checklistForm.setData('frequency', event.target.value)}
                                >
                                    {options.frequencies.map((frequency) => (
                                        <option key={frequency.value} value={frequency.value}>
                                            {frequency.label}
                                        </option>
                                    ))}
                                </Select>
                                <ErrorText>{checklistForm.errors.frequency}</ErrorText>
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="checklist-description">Descripción</Label>
                            <Input
                                id="checklist-description"
                                value={checklistForm.data.description}
                                onChange={(event) => checklistForm.setData('description', event.target.value)}
                                placeholder="Opcional"
                            />
                            <ErrorText>{checklistForm.errors.description}</ErrorText>
                        </div>
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label>Tareas</Label>
                                <Button type="button" variant="outline" size="sm" onClick={addChecklistItem}>
                                    <Plus className="size-3.5" />
                                    Añadir tarea
                                </Button>
                            </div>
                            <div className="space-y-2">
                                {checklistForm.data.items.map((item, index) => (
                                    <div key={index} className="flex items-center gap-2">
                                        <Input
                                            value={item.label}
                                            onChange={(event) => setChecklistItem(index, event.target.value)}
                                            placeholder={`Tarea ${index + 1}`}
                                        />
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            aria-label={`Quitar tarea ${index + 1}`}
                                            onClick={() => removeChecklistItem(index)}
                                        >
                                            <X className="size-4" />
                                        </Button>
                                    </div>
                                ))}
                            </div>
                            <ErrorText>{checklistForm.errors.items}</ErrorText>
                        </div>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                className="size-4 accent-primary"
                                checked={checklistForm.data.is_active}
                                onChange={(event) => checklistForm.setData('is_active', event.target.checked)}
                            />
                            Checklist activo
                        </label>
                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setChecklistOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={checklistForm.processing}>
                                {editingChecklist ? 'Guardar cambios' : 'Crear checklist'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </TenantLayout>
    );
}
