import { Head, Link, router, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import {
    ArrowLeftRight,
    CheckCircle2,
    Clock,
    DoorOpen,
    KeyRound,
    QrCode,
    Search,
    ShieldAlert,
    UserCheck,
    Users,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { AccessResultBadge } from '@/components/class-status-badge';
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
import { formatDate, formatDateTime } from '@/lib/format';

function formatTime(value) {
    if (!value) {
        return 'Sin registros';
    }

    return new Date(value).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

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

export default function AccessIndex({
    logs,
    members,
    sessions,
    filters,
    directions,
    methods,
    stats,
    can_manage_access,
    can_view_classes,
}) {
    const [date, setDate] = useState(filters.date ?? '');
    const [search, setSearch] = useState(filters.search ?? '');
    const [accessOpen, setAccessOpen] = useState(false);

    const accessForm = useForm({
        member_id: '',
        direction: 'in',
        method: 'manual',
        class_session_id: '',
        notes: '',
    });

    useEffect(() => {
        setDate(filters.date ?? '');
        setSearch(filters.search ?? '');
    }, [filters.date, filters.search]);

    const applyFilters = (overrides = {}) => {
        router.get(
            '/app/access',
            {
                date: overrides.date ?? date,
                search: overrides.search ?? (search || undefined),
            },
            { preserveState: true, replace: true },
        );
    };

    const submitAccess = (event) => {
        event.preventDefault();

        accessForm.post('/app/access', {
            preserveScroll: true,
            onSuccess: () => {
                accessForm.setData({ ...accessForm.data, member_id: '', class_session_id: '', notes: '' });
                setAccessOpen(false);
            },
        });
    };

    return (
        <TenantLayout>
            <Head title="Control de accesos" />

            <PageHeader
                icon={KeyRound}
                eyebrow="Clases y accesos"
                title="Control de accesos"
                description="Registra entradas y salidas, valida la membresia del socio y consulta el historial del dia."
                actions={
                    <>
                        {can_view_classes && (
                            <Button variant="outline" asChild>
                                <Link href="/app/classes">
                                    <DoorOpen className="size-4" />
                                    Agenda de clases
                                </Link>
                            </Button>
                        )}
                        <Button variant="outline" asChild>
                            <Link href="/app/members">
                                <Users className="size-4" />
                                Socios
                            </Link>
                        </Button>
                        {can_manage_access && (
                            <Button onClick={() => setAccessOpen(true)} disabled={members.length === 0}>
                                <QrCode className="size-4" />
                                Registrar acceso
                            </Button>
                        )}
                    </>
                }
            />

            <MetricStrip
                className="mt-6"
                items={[
                    {
                        icon: UserCheck,
                        label: 'Accesos del dia',
                        value: stats.total,
                        detail: formatDate(filters.date),
                    },
                    {
                        icon: CheckCircle2,
                        label: 'Permitidos',
                        value: stats.granted,
                        detail: 'Con membresia vigente',
                        tone: 'success',
                    },
                    {
                        icon: ShieldAlert,
                        label: 'Denegados',
                        value: stats.denied,
                        detail: 'Sin acceso al gimnasio',
                        tone: 'danger',
                    },
                    {
                        icon: Clock,
                        label: 'Ultima entrada',
                        value: formatTime(stats.last_entry),
                        detail: `${stats.unique_members} socios distintos`,
                        tone: 'warning',
                    },
                ]}
            />

            <div className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3">
                <div className="space-y-1.5">
                    <Label htmlFor="access-date">Fecha</Label>
                    <Input
                        id="access-date"
                        type="date"
                        value={date}
                        onChange={(event) => {
                            setDate(event.target.value);
                            applyFilters({ date: event.target.value });
                        }}
                        className="w-full sm:w-44"
                    />
                </div>
                <form
                    className="relative min-w-52 flex-1"
                    onSubmit={(event) => {
                        event.preventDefault();
                        applyFilters();
                    }}
                >
                    <Label htmlFor="access-search" className="mb-1.5 block">
                        Buscar socio
                    </Label>
                    <Search className="pointer-events-none absolute bottom-2.5 left-3 size-4 text-muted-foreground" />
                    <Input
                        id="access-search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Nombre o documento"
                        className="pl-9"
                    />
                </form>
                <Button type="button" variant="outline" onClick={() => applyFilters()}>
                    Filtrar
                </Button>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div>
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <ArrowLeftRight className="size-4 text-primary" />
                            Historial de accesos
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {logs.total} registros en la fecha seleccionada.
                        </p>
                    </div>
                    <Badge variant="outline">{logs.data.length} en esta pagina</Badge>
                </div>

                {logs.data.length === 0 ? (
                    <div className="p-4">
                        <EmptyState
                            icon={ArrowLeftRight}
                            title="No hay accesos registrados"
                            description={
                                can_manage_access
                                    ? 'Registra la primera entrada con el boton de la cabecera.'
                                    : 'Los accesos del dia apareceran aqui.'
                            }
                        />
                    </div>
                ) : (
                    <div className="overflow-x-auto px-4 py-3">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <th className="pb-3 pr-4 font-medium">Hora</th>
                                    <th className="pb-3 pr-4 font-medium">Socio</th>
                                    <th className="pb-3 pr-4 font-medium">Tipo</th>
                                    <th className="pb-3 pr-4 font-medium">Metodo</th>
                                    <th className="pb-3 pr-4 font-medium">Resultado</th>
                                    <th className="pb-3 font-medium">Clase</th>
                                </tr>
                            </thead>
                            <tbody>
                                {logs.data.map((log) => (
                                    <tr key={log.id} className="border-b last:border-0">
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {formatDateTime(log.checked_in_at)}
                                        </td>
                                        <td className="py-3 pr-4">
                                            <p className="font-medium">{log.member.full_name}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {log.member.document_number}
                                            </p>
                                        </td>
                                        <td className="py-3 pr-4">
                                            <Badge variant="outline">{log.direction_label}</Badge>
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">{log.method_label}</td>
                                        <td className="py-3 pr-4">
                                            <AccessResultBadge granted={log.granted} />
                                            {log.reason && (
                                                <p className="mt-1 text-xs text-muted-foreground">{log.reason}</p>
                                            )}
                                        </td>
                                        <td className="py-3 text-muted-foreground">
                                            {log.class_name || 'Libre'}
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

            <div className="mt-4 rounded-xl border bg-muted/30 p-4">
                <p className="flex items-center gap-2 text-sm font-semibold">
                    <ShieldAlert className="size-4 text-primary" />
                    Reglas de acceso
                </p>
                <ul className="mt-2 grid gap-1 text-sm text-muted-foreground sm:grid-cols-3">
                    <li>La entrada requiere socio activo y membresia vigente.</li>
                    <li>Las salidas se registran siempre.</li>
                    <li>Los intentos denegados quedan auditados con su motivo.</li>
                </ul>
            </div>

            <Dialog open={accessOpen} onOpenChange={setAccessOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Registrar acceso</DialogTitle>
                        <DialogDescription>Valida la membresia antes de permitir la entrada.</DialogDescription>
                    </DialogHeader>
                    {members.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            No hay socios activos con membresia vigente.
                        </p>
                    ) : (
                        <form onSubmit={submitAccess} className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="access-member">Socio</Label>
                                <Select
                                    id="access-member"
                                    value={accessForm.data.member_id}
                                    onChange={(event) => accessForm.setData('member_id', event.target.value)}
                                >
                                    <option value="">Selecciona un socio</option>
                                    {members.map((member) => (
                                        <option key={member.id} value={member.id}>
                                            {member.full_name} - {member.document_number}
                                        </option>
                                    ))}
                                </Select>
                                {accessForm.errors.member_id && (
                                    <p className="text-xs text-destructive">{accessForm.errors.member_id}</p>
                                )}
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="access-direction">Tipo</Label>
                                    <Select
                                        id="access-direction"
                                        value={accessForm.data.direction}
                                        onChange={(event) => accessForm.setData('direction', event.target.value)}
                                    >
                                        {directions.map((direction) => (
                                            <option key={direction.value} value={direction.value}>
                                                {direction.label}
                                            </option>
                                        ))}
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="access-method">Metodo</Label>
                                    <Select
                                        id="access-method"
                                        value={accessForm.data.method}
                                        onChange={(event) => accessForm.setData('method', event.target.value)}
                                    >
                                        {methods.map((method) => (
                                            <option key={method.value} value={method.value}>
                                                {method.label}
                                            </option>
                                        ))}
                                    </Select>
                                </div>
                            </div>

                            {sessions.length > 0 && (
                                <div className="space-y-2">
                                    <Label htmlFor="access-session">Sesion de clase</Label>
                                    <Select
                                        id="access-session"
                                        value={accessForm.data.class_session_id}
                                        onChange={(event) =>
                                            accessForm.setData('class_session_id', event.target.value)
                                        }
                                    >
                                        <option value="">Acceso libre</option>
                                        {sessions.map((session) => (
                                            <option key={session.id} value={session.id}>
                                                {formatTime(session.starts_at)} - {session.label}
                                            </option>
                                        ))}
                                    </Select>
                                </div>
                            )}

                            <div className="space-y-2">
                                <Label htmlFor="access-notes">Notas</Label>
                                <Textarea
                                    id="access-notes"
                                    value={accessForm.data.notes}
                                    onChange={(event) => accessForm.setData('notes', event.target.value)}
                                    placeholder="Opcional"
                                />
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="ghost" onClick={() => setAccessOpen(false)}>
                                    Cancelar
                                </Button>
                                <Button type="submit" disabled={accessForm.processing}>
                                    Registrar acceso
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
        </TenantLayout>
    );
}
