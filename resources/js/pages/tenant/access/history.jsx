import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { Eye, History, RotateCcw, Search } from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useDebouncedSearch } from '@/hooks/use-debounce';
import { formatDateTime } from '@/lib/format';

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

export default function AccessHistory({ logs, filters }) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [from, setFrom] = useState(filters.from ?? '');
    const [to, setTo] = useState(filters.to ?? '');
    const [direction, setDirection] = useState(filters.direction ?? '');
    const [result, setResult] = useState(filters.result ?? '');

    useEffect(() => {
        setSearch(filters.search ?? '');
        setFrom(filters.from ?? '');
        setTo(filters.to ?? '');
        setDirection(filters.direction ?? '');
        setResult(filters.result ?? '');
    }, [filters.search, filters.from, filters.to, filters.direction, filters.result]);

    const applyFilters = (next = {}) => {
        router.get(
            '/app/access/history',
            {
                search: next.search ?? search,
                from: next.from ?? from,
                to: next.to ?? to,
                direction: next.direction ?? direction,
                result: next.result ?? result,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    useDebouncedSearch(search, filters.search, (value) => applyFilters({ search: value }));

    const hasFilters = Boolean(search || from || to || direction || result);

    const clearFilters = () => {
        setSearch('');
        setFrom('');
        setTo('');
        setDirection('');
        setResult('');
        router.get('/app/access/history', {}, { preserveState: true, replace: true });
    };

    return (
        <TenantLayout>
            <Head title="Historial de asistencia" />

            <PageHeader
                icon={History}
                eyebrow="Asistencia"
                title="Historial de asistencia"
                description="Consulta y filtra todas las entradas y salidas registradas en el gimnasio."
            />

            <div className="mt-5 flex flex-wrap items-center gap-2.5 rounded-xl border bg-card p-3">
                <form
                    className="relative min-w-56 flex-1"
                    onSubmit={(event) => {
                        event.preventDefault();
                        applyFilters();
                    }}
                >
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Buscar por cliente, código o documento"
                        className="pl-9"
                    />
                </form>

                <Select
                    value={direction}
                    onChange={(event) => {
                        setDirection(event.target.value);
                        applyFilters({ direction: event.target.value });
                    }}
                    className="w-full sm:w-36"
                >
                    <option value="">Entrada / Salida</option>
                    <option value="in">Entrada</option>
                    <option value="out">Salida</option>
                </Select>

                <Select
                    value={result}
                    onChange={(event) => {
                        setResult(event.target.value);
                        applyFilters({ result: event.target.value });
                    }}
                    className="w-full sm:w-36"
                >
                    <option value="">Todos</option>
                    <option value="granted">Permitido</option>
                    <option value="denied">Denegado</option>
                </Select>

                <Input
                    type="date"
                    value={from}
                    onChange={(event) => {
                        setFrom(event.target.value);
                        applyFilters({ from: event.target.value });
                    }}
                    className="w-full sm:w-40"
                    title="Desde"
                />

                <Input
                    type="date"
                    value={to}
                    onChange={(event) => {
                        setTo(event.target.value);
                        applyFilters({ to: event.target.value });
                    }}
                    className="w-full sm:w-40"
                    title="Hasta"
                />

                {hasFilters && (
                    <Button type="button" variant="outline" size="icon" onClick={clearFilters} title="Limpiar filtros">
                        <RotateCcw className="size-4" />
                    </Button>
                )}
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div>
                        <p className="text-sm font-semibold">Registros de asistencia</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {logs.total} {logs.total === 1 ? 'registro encontrado' : 'registros encontrados'}.
                        </p>
                    </div>
                    <Badge variant="outline">{logs.data.length} en esta página</Badge>
                </div>

                {logs.data.length === 0 ? (
                    <div className="p-4">
                        <EmptyState
                            icon={History}
                            title="Sin registros para estos filtros"
                            description="Prueba cambiando el rango de fechas o limpiando la búsqueda."
                        />
                    </div>
                ) : (
                    <div className="overflow-x-auto px-4 py-3">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <th className="pb-3 pr-4 font-medium">Fecha y hora</th>
                                    <th className="pb-3 pr-4 font-medium">Cliente</th>
                                    <th className="pb-3 pr-4 font-medium">Tipo</th>
                                    <th className="pb-3 pr-4 font-medium">Método</th>
                                    <th className="pb-3 pr-4 font-medium">Resultado</th>
                                    <th className="pb-3 pr-4 font-medium">Registrado por</th>
                                    <th className="pb-3 text-right font-medium">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {logs.data.map((log) => (
                                    <tr key={log.id} className="border-b last:border-0">
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {formatDateTime(log.checked_in_at)}
                                        </td>
                                        <td className="py-3 pr-4">
                                            <div className="flex items-center gap-1.5">
                                                {log.member?.access_code && (
                                                    <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                                                        #{log.member.access_code}
                                                    </span>
                                                )}
                                                <span className="font-medium">{log.member?.full_name || 'Cliente'}</span>
                                            </div>
                                            {log.member?.document_number && (
                                                <p className="text-xs text-muted-foreground">
                                                    {log.member.document_number}
                                                </p>
                                            )}
                                        </td>
                                        <td className="py-3 pr-4">
                                            <Badge variant="outline">{log.direction_label}</Badge>
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">{log.method_label}</td>
                                        <td className="py-3 pr-4">
                                            <Badge variant={log.granted ? 'success' : 'destructive'}>
                                                {log.granted ? 'Permitido' : 'Denegado'}
                                            </Badge>
                                            {!log.granted && log.reason && (
                                                <p className="mt-0.5 text-xs text-muted-foreground">{log.reason}</p>
                                            )}
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {log.registered_by || 'Sistema'}
                                        </td>
                                        <td className="py-3 text-right">
                                            {log.member?.id ? (
                                                <Button variant="outline" size="icon" asChild>
                                                    <Link
                                                        href={`/app/members/${log.member.id}`}
                                                        aria-label={`Ver ficha de ${log.member.full_name}`}
                                                        title="Ver ficha del cliente"
                                                    >
                                                        <Eye className="size-4" />
                                                    </Link>
                                                </Button>
                                            ) : (
                                                <Button variant="outline" size="icon" disabled title="Sin ficha">
                                                    <Eye className="size-4" />
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="px-4 pb-3">
                    <Pagination links={logs.links} />
                </div>
            </div>
        </TenantLayout>
    );
}
