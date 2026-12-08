import { Head, Link, router, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import {
    ArrowRight,
    CalendarClock,
    Download,
    Eye,
    Pencil,
    Search,
    UserPlus,
    Users,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { MemberStatusBadge } from '@/components/member-status-badge';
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
import { Select } from '@/components/ui/select';
import { formatDate } from '@/lib/format';
import { MemberFields } from './member-fields';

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

export default function MembersIndex({
    members,
    filters,
    statuses,
    documentTypes,
    plans,
    today,
    usage,
    can_create,
    can_manage_plans,
}) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [status, setStatus] = useState(filters.status ?? '');
    const [createOpen, setCreateOpen] = useState(false);
    const percent = usage.limit ? Math.min(100, Math.round((usage.total / usage.limit) * 100)) : 0;

    const form = useForm({
        first_name: '',
        last_name: '',
        document_type: documentTypes[0]?.value ?? 'dni',
        document_number: '',
        email: '',
        phone: '',
        birthdate: '',
        gender: 'unspecified',
        address: '',
        emergency_contact_name: '',
        emergency_contact_phone: '',
        notes: '',
        status: 'active',
        joined_at: today,
        membership_plan_id: '',
        starts_on: today,
    });

    useEffect(() => {
        setSearch(filters.search ?? '');
        setStatus(filters.status ?? '');
    }, [filters.search, filters.status]);

    const applyFilters = (next = {}) => {
        router.get(
            '/app/members',
            {
                search: next.search ?? search,
                status: next.status ?? status,
            },
            { preserveState: true, replace: true },
        );
    };

    const openCreate = () => {
        form.reset();
        form.clearErrors();
        setCreateOpen(true);
    };

    const submit = (event) => {
        event.preventDefault();
        form.post('/app/members', {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                setCreateOpen(false);
            },
        });
    };

    return (
        <TenantLayout>
            <Head title="Socios" />

            <PageHeader
                icon={Users}
                eyebrow="Socios y membresias"
                title="Socios del gimnasio"
                description="Altas, datos de contacto, membresias y renovaciones. Cada socio pertenece solo a este gimnasio."
                actions={
                    <>
                        <Button variant="outline" asChild>
                            <a
                                href={`/app/members/export?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`}
                            >
                                <Download className="size-4" />
                                Exportar
                            </a>
                        </Button>
                        {can_manage_plans && (
                            <Button variant="outline" asChild>
                                <Link href="/app/membership-plans">
                                    <CalendarClock className="size-4" />
                                    Planes
                                </Link>
                            </Button>
                        )}
                        {can_create ? (
                            <Button onClick={openCreate}>
                                <UserPlus className="size-4" />
                                Nuevo socio
                            </Button>
                        ) : (
                            <Button disabled>
                                <UserPlus className="size-4" />
                                Limite del plan alcanzado
                            </Button>
                        )}
                    </>
                }
            />

            <MetricStrip
                className="mt-6"
                items={[
                    {
                        icon: Users,
                        label: 'Socios',
                        value: usage.total,
                        detail: 'Registros activos en el gimnasio',
                    },
                    {
                        icon: Users,
                        label: 'Activos',
                        value: usage.active,
                        detail: 'Pueden entrenar',
                        tone: 'success',
                    },
                    {
                        icon: CalendarClock,
                        label: 'Con membresia',
                        value: members.data.filter((member) => member.current_membership).length,
                        detail: 'En esta pagina',
                    },
                    {
                        icon: CalendarClock,
                        label: 'Capacidad del plan',
                        value: usage.limit ? `${usage.total} / ${usage.limit}` : usage.total,
                        detail: usage.limit ? `${percent}% utilizado` : 'Sin limite configurado',
                        tone: percent >= 90 ? 'warning' : 'primary',
                    },
                ]}
            />

            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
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
                        placeholder="Buscar por nombre, documento o correo"
                        className="pl-9"
                    />
                </form>
                <Select
                    value={status}
                    onChange={(event) => {
                        setStatus(event.target.value);
                        applyFilters({ status: event.target.value });
                    }}
                    className="w-full sm:w-52"
                >
                    <option value="">Todos los estados</option>
                    {statuses.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))}
                </Select>
                <Button type="button" variant="outline" onClick={() => applyFilters()}>
                    Filtrar
                </Button>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div>
                        <p className="text-sm font-semibold">Listado de socios</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {members.total} {members.total === 1 ? 'socio registrado' : 'socios registrados'}.
                        </p>
                    </div>
                    <Badge variant="outline">{members.per_page} por pagina</Badge>
                </div>

                {members.data.length === 0 ? (
                    <div className="p-4">
                        <div className="rounded-lg border border-dashed p-10 text-center">
                            <p className="text-sm font-medium">No hay socios que coincidan con el filtro.</p>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Registra un socio o cambia los filtros de busqueda.
                            </p>
                        </div>
                    </div>
                ) : (
                    <div className="overflow-x-auto px-4 py-3">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <th className="pb-3 pr-4 font-medium">Socio</th>
                                    <th className="pb-3 pr-4 font-medium">Documento</th>
                                    <th className="pb-3 pr-4 font-medium">Estado</th>
                                    <th className="pb-3 pr-4 font-medium">Membresia</th>
                                    <th className="pb-3 pr-4 font-medium">Alta</th>
                                    <th className="pb-3 text-right font-medium">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {members.data.map((member) => (
                                    <tr key={member.id} className="border-b last:border-0">
                                        <td className="py-3 pr-4">
                                            <p className="font-medium">{member.full_name}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {member.email ?? member.phone ?? 'Sin contacto'}
                                            </p>
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {member.document_type_label} {member.document_number}
                                        </td>
                                        <td className="py-3 pr-4">
                                            <MemberStatusBadge status={member.status} label={member.status_label} />
                                        </td>
                                        <td className="py-3 pr-4">
                                            {member.current_membership ? (
                                                <div>
                                                    <p className="font-medium">{member.current_membership.plan_name}</p>
                                                    <p className="text-xs text-muted-foreground">
                                                        Vence {formatDate(member.current_membership.ends_on)}
                                                    </p>
                                                </div>
                                            ) : (
                                                <span className="text-xs text-muted-foreground">Sin membresia</span>
                                            )}
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {formatDate(member.joined_at)}
                                        </td>
                                        <td className="py-3">
                                            <div className="flex justify-end gap-2">
                                                <Button variant="outline" size="sm" asChild>
                                                    <Link href={`/app/members/${member.id}`}>
                                                        <Eye className="size-3.5" />
                                                        Ver
                                                    </Link>
                                                </Button>
                                                {member.can_update && (
                                                    <Button variant="outline" size="icon" asChild>
                                                        <Link
                                                            href={`/app/members/${member.id}/edit`}
                                                            aria-label={`Editar ${member.full_name}`}
                                                        >
                                                            <Pencil className="size-3.5" />
                                                        </Link>
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <Pagination links={members.links} />
                    </div>
                )}
            </div>

            {!can_create && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-4 text-sm">
                    <div className="flex items-center gap-2">
                        <CalendarClock className="size-4 text-primary" />
                        <span>
                            El plan actual permite {usage.limit} socios. Amplia el plan para registrar mas socios.
                        </span>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                        <Link href="/app">
                            Ir al panel
                            <ArrowRight className="size-3.5" />
                        </Link>
                    </Button>
                </div>
            )}

            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent className="sm:max-w-3xl">
                    <DialogHeader>
                        <DialogTitle>Nuevo socio</DialogTitle>
                        <DialogDescription>
                            Registra los datos del socio y, si lo deseas, asigna su primera membresia.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submit} className="space-y-6">
                        <MemberFields
                            form={form}
                            statuses={statuses}
                            documentTypes={documentTypes}
                            compact
                            plans={plans}
                            today={today}
                            showMembership
                        />
                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                <UserPlus className="size-4" />
                                Registrar socio
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </TenantLayout>
    );
}
