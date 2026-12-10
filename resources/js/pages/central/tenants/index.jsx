import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { Ban, Building2, CheckCircle2, Eye, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useDebouncedSearch } from '@/hooks/use-debounce';
import { CentralLayout } from '@/layouts/central-layout';
import { StatusBadge, statusLabels } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

export default function TenantIndex({ tenants, filters, statuses }) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [status, setStatus] = useState(filters.status ?? '');
    const [togglingId, setTogglingId] = useState(null);

    const toggleTenantStatus = (tenant) => {
        const nextStatus = tenant.status === 'active' ? 'suspended' : 'active';
        setTogglingId(tenant.id);
        router.patch(
            `/central/tenants/${tenant.id}/status`,
            { status: nextStatus },
            {
                preserveScroll: true,
                onError: () => toast.error('No se pudo actualizar el estado del cliente.'),
                onFinish: () => setTogglingId(null),
            },
        );
    };

    useEffect(() => {
        setSearch(filters.search ?? '');
        setStatus(filters.status ?? '');
    }, [filters.search, filters.status]);

    const applyFilters = (next = {}) => {
        router.get(
            '/central/tenants',
            { search: next.search ?? search, status: next.status ?? status },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    useDebouncedSearch(search, filters.search, (value) => applyFilters({ search: value }));

    const submit = (event) => {
        event.preventDefault();
        applyFilters();
    };

    return (
        <CentralLayout>
            <Head title="Clientes" />

            <PageHeader
                icon={Building2}
                eyebrow="Multitenant"
                title="Clientes"
                description="Cada cliente es un gimnasio con su propio subdominio, plan, usuarios y modulos."
                actions={
                    <Button asChild>
                        <Link href="/central/tenants/create">
                            <Plus className="size-4" />
                            Nuevo cliente
                        </Link>
                    </Button>
                }
            />

            <form onSubmit={submit} className="mt-6 flex flex-col gap-3 rounded-xl border bg-card p-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Buscar por nombre, slug o dominio"
                        className="pl-9"
                    />
                </div>
                <Select
                    value={status}
                    onChange={(event) => {
                        setStatus(event.target.value);
                        applyFilters({ status: event.target.value });
                    }}
                    className="w-full sm:w-48"
                >
                    <option value="">Todos los estados</option>
                    {statuses.map((item) => (
                        <option key={item} value={item}>
                            {statusLabels[item] ?? item}
                        </option>
                    ))}
                </Select>
            </form>

            <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div>
                        <p className="text-sm font-semibold">Clientes de la plataforma</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {tenants.length} {tenants.length === 1 ? 'cliente listado' : 'clientes listados'}.
                        </p>
                    </div>
                    <Badge variant="outline">{tenants.length} resultados</Badge>
                </div>

                {tenants.length === 0 ? (
                    <div className="p-4">
                        <EmptyState
                            icon={Building2}
                            title="No hay clientes que coincidan"
                            description="Ajusta los filtros o crea un cliente nuevo."
                            action={
                                <Button size="sm" asChild>
                                    <Link href="/central/tenants/create">
                                        <Plus className="size-4" />
                                        Nuevo cliente
                                    </Link>
                                </Button>
                            }
                        />
                    </div>
                ) : (
                    <div className="overflow-x-auto px-4 py-3">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <th className="pb-3 pr-4 font-medium">Cliente</th>
                                    <th className="pb-3 pr-4 font-medium">Dominio</th>
                                    <th className="pb-3 pr-4 font-medium">Plan</th>
                                    <th className="pb-3 pr-4 font-medium">Usuarios</th>
                                    <th className="pb-3 pr-4 font-medium">Estado</th>
                                    <th className="pb-3 text-right font-medium">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {tenants.map((tenant) => (
                                    <tr key={tenant.id} className="border-b last:border-0">
                                        <td className="py-3 pr-4">
                                            <p className="font-medium">{tenant.name}</p>
                                            <p className="text-xs text-muted-foreground">{tenant.slug}</p>
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {tenant.domain ?? 'Sin dominio'}
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {tenant.plan?.name ?? 'Sin plan'}
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">{tenant.users_count}</td>
                                        <td className="py-3 pr-4">
                                            <StatusBadge status={tenant.status} />
                                        </td>
                                        <td className="py-3">
                                            <div className="flex justify-end gap-1.5">
                                                <Button
                                                    type="button"
                                                    variant={tenant.status === 'active' ? 'outline' : 'default'}
                                                    size="icon"
                                                    disabled={togglingId === tenant.id}
                                                    onClick={() => toggleTenantStatus(tenant)}
                                                    aria-label={
                                                        tenant.status === 'active'
                                                            ? `Suspender ${tenant.name}`
                                                            : `Activar ${tenant.name}`
                                                    }
                                                    title={
                                                        tenant.status === 'active'
                                                            ? 'Suspender cliente'
                                                            : 'Activar cliente'
                                                    }
                                                >
                                                    {tenant.status === 'active' ? (
                                                        <Ban className="size-4" />
                                                    ) : (
                                                        <CheckCircle2 className="size-4" />
                                                    )}
                                                </Button>
                                                <Button variant="outline" size="icon" asChild>
                                                    <Link
                                                        href={`/central/tenants/${tenant.id}`}
                                                        aria-label={`Ver y editar ${tenant.name}`}
                                                        title="Ver y editar cliente"
                                                    >
                                                        <Eye className="size-4" />
                                                    </Link>
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </CentralLayout>
    );
}
