import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import {
    AlertTriangle,
    ArrowLeft,
    CalendarClock,
    CalendarDays,
    CreditCard,
    History,
    Mail,
    MapPin,
    Pencil,
    Phone,
    Plus,
    Receipt,
    Trash2,
    User,
    UserCheck,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { MemberStatusBadge, MembershipStatusBadge } from '@/components/member-status-badge';
import { EmptyState } from '@/components/empty-state';
import { MetricStrip } from '@/components/metric-strip';
import { PageHeader } from '@/components/page-header';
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
import { addDays, formatCurrency, formatDate } from '@/lib/format';

function DataRow({ icon: Icon, label, value }) {
    return (
        <div className="flex items-start gap-3">
            <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-4" />
            </div>
            <div className="min-w-0">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
                <p className="truncate text-sm font-medium">{value || 'Sin dato'}</p>
            </div>
        </div>
    );
}

export default function MemberShow({
    member,
    current_membership,
    history,
    plans,
    can_update,
    can_delete,
    can_manage_memberships,
    can_manage_plans,
    can_view_billing,
    default_starts_on,
}) {
    const [deleteConfirm, setDeleteConfirm] = useState(false);
    const [cancelConfirm, setCancelConfirm] = useState(false);
    const [membershipOpen, setMembershipOpen] = useState(false);

    const form = useForm({
        membership_plan_id: plans[0]?.id ?? '',
        starts_on: default_starts_on,
        notes: '',
    });

    const selectedPlan = plans.find((plan) => plan.id === form.data.membership_plan_id);
    const expectedEnd = selectedPlan ? addDays(form.data.starts_on, selectedPlan.duration_days - 1) : null;

    const assignMembership = (event) => {
        event.preventDefault();
        form.post(`/app/members/${member.id}/memberships`, {
            preserveScroll: true,
            onSuccess: () => {
                form.reset('notes');
                setMembershipOpen(false);
            },
        });
    };

    const cancelMembership = () => {
        router.delete(`/app/members/${member.id}/memberships/${current_membership.id}`, {
            preserveScroll: true,
            onFinish: () => setCancelConfirm(false),
        });
    };

    const removeMember = () => {
        router.delete(`/app/members/${member.id}`);
    };

    return (
        <TenantLayout>
            <Head title={member.full_name} />

            <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2">
                <Link href="/app/members">
                    <ArrowLeft className="size-4" />
                    Volver a socios
                </Link>
            </Button>

            <PageHeader
                icon={User}
                eyebrow="Ficha del socio"
                title={member.full_name}
                description={`${member.document_type_label} ${member.document_number}${member.email ? ` - ${member.email}` : ''}`}
                meta={<MemberStatusBadge status={member.status} label={member.status_label} />}
                actions={
                    <>
                        {can_view_billing && (
                            <Button variant="outline" asChild>
                                <Link href={`/app/invoices?member_id=${member.id}`}>
                                    <Receipt className="size-4" />
                                    Recibos
                                </Link>
                            </Button>
                        )}
                        {can_update && (
                            <Button variant="outline" asChild>
                                <Link href={`/app/members/${member.id}/edit`}>
                                    <Pencil className="size-4" />
                                    Editar
                                </Link>
                            </Button>
                        )}
                        {can_manage_memberships && plans.length > 0 && (
                            <Button onClick={() => setMembershipOpen(true)}>
                                <Plus className="size-4" />
                                Nueva membresia
                            </Button>
                        )}
                        {can_delete &&
                            (deleteConfirm ? (
                                <>
                                    <Button variant="destructive" onClick={removeMember}>
                                        Confirmar baja
                                    </Button>
                                    <Button variant="ghost" onClick={() => setDeleteConfirm(false)}>
                                        Cancelar
                                    </Button>
                                </>
                            ) : (
                                <Button variant="outline" onClick={() => setDeleteConfirm(true)}>
                                    <Trash2 className="size-4" />
                                    Dar de baja
                                </Button>
                            ))}
                    </>
                }
            />

            <MetricStrip
                className="mt-6"
                items={[
                    {
                        icon: UserCheck,
                        label: 'Estado',
                        value: member.status_label,
                        detail: `Alta ${formatDate(member.joined_at)}`,
                    },
                    {
                        icon: CreditCard,
                        label: 'Plan actual',
                        value: current_membership?.plan_name ?? 'Sin membresia',
                        detail: current_membership
                            ? formatCurrency(current_membership.price_cents)
                            : 'Asigna un plan',
                    },
                    {
                        icon: CalendarClock,
                        label: 'Vencimiento',
                        value: current_membership ? formatDate(current_membership.ends_on) : 'Sin fecha',
                        detail: current_membership
                            ? `Desde ${formatDate(current_membership.starts_on)}`
                            : 'Sin periodo activo',
                        tone: 'warning',
                    },
                    {
                        icon: CalendarDays,
                        label: 'Dias restantes',
                        value: current_membership ? current_membership.days_left : 0,
                        detail: current_membership ? 'Hasta el vencimiento' : 'Sin membresia vigente',
                        tone: 'success',
                    },
                ]}
            />

            <div className="mt-4 grid gap-4 xl:grid-cols-3">
                <div className="space-y-4 xl:col-span-2">
                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
                            <div>
                                <p className="flex items-center gap-2 text-sm font-semibold">
                                    <CreditCard className="size-4 text-primary" />
                                    Membresia actual
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    Periodo vigente o ultima membresia registrada.
                                </p>
                            </div>
                            {current_membership && (
                                <MembershipStatusBadge
                                    status={current_membership.status}
                                    label={current_membership.status_label}
                                />
                            )}
                        </div>
                        <div className="p-4">
                            {current_membership ? (
                                <div className="space-y-4">
                                    <dl className="grid gap-3 sm:grid-cols-3">
                                        <div className="rounded-lg border bg-muted/30 p-3">
                                            <dt className="text-xs text-muted-foreground">Plan</dt>
                                            <dd className="mt-1 text-sm font-medium">
                                                {current_membership.plan_name}
                                            </dd>
                                        </div>
                                        <div className="rounded-lg border bg-muted/30 p-3">
                                            <dt className="text-xs text-muted-foreground">Inicio</dt>
                                            <dd className="mt-1 text-sm font-medium">
                                                {formatDate(current_membership.starts_on)}
                                            </dd>
                                        </div>
                                        <div className="rounded-lg border bg-muted/30 p-3">
                                            <dt className="text-xs text-muted-foreground">Fin</dt>
                                            <dd className="mt-1 text-sm font-medium">
                                                {formatDate(current_membership.ends_on)}
                                            </dd>
                                        </div>
                                    </dl>

                                    {can_manage_memberships &&
                                        (cancelConfirm ? (
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Button variant="destructive" size="sm" onClick={cancelMembership}>
                                                    Confirmar cancelacion
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => setCancelConfirm(false)}
                                                >
                                                    Volver
                                                </Button>
                                            </div>
                                        ) : (
                                            <Button variant="outline" size="sm" onClick={() => setCancelConfirm(true)}>
                                                <Trash2 className="size-3.5" />
                                                Cancelar membresia
                                            </Button>
                                        ))}
                                </div>
                            ) : (
                                <EmptyState
                                    icon={CreditCard}
                                    title="El socio no tiene una membresia vigente"
                                    description={
                                        can_manage_memberships && plans.length > 0
                                            ? 'Asigna una nueva membresia desde el boton de la cabecera.'
                                            : 'Cuando se asigne una membresia aparecera aqui.'
                                    }
                                />
                            )}
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                            <div>
                                <p className="flex items-center gap-2 text-sm font-semibold">
                                    <History className="size-4 text-primary" />
                                    Historial de membresias
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    Todas las membresias registradas para este socio.
                                </p>
                            </div>
                            <span className="text-xs text-muted-foreground">{history.length} registros</span>
                        </div>

                        {history.length === 0 ? (
                            <div className="p-4">
                                <EmptyState
                                    icon={History}
                                    title="Todavia no hay membresias registradas"
                                    description="Las membresias asignadas se listaran en este historial."
                                />
                            </div>
                        ) : (
                            <div className="overflow-x-auto px-4 py-3">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                            <th className="pb-3 pr-4 font-medium">Plan</th>
                                            <th className="pb-3 pr-4 font-medium">Inicio</th>
                                            <th className="pb-3 pr-4 font-medium">Fin</th>
                                            <th className="pb-3 pr-4 font-medium">Importe</th>
                                            <th className="pb-3 font-medium">Estado</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {history.map((item) => (
                                            <tr key={item.id} className="border-b last:border-0">
                                                <td className="py-3 pr-4 font-medium">{item.plan_name}</td>
                                                <td className="py-3 pr-4 text-muted-foreground">
                                                    {formatDate(item.starts_on)}
                                                </td>
                                                <td className="py-3 pr-4 text-muted-foreground">
                                                    {formatDate(item.ends_on)}
                                                </td>
                                                <td className="py-3 pr-4 text-muted-foreground">
                                                    {formatCurrency(item.price_cents)}
                                                </td>
                                                <td className="py-3">
                                                    <MembershipStatusBadge
                                                        status={item.status}
                                                        label={item.status_label}
                                                    />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>

                <div className="space-y-4">
                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="border-b px-4 py-3">
                            <p className="text-sm font-semibold">Contacto</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Datos para avisos y comunicacion.
                            </p>
                        </div>
                        <div className="space-y-4 p-4">
                            <DataRow icon={Mail} label="Correo" value={member.email} />
                            <DataRow icon={Phone} label="Telefono" value={member.phone} />
                            <DataRow icon={MapPin} label="Direccion" value={member.address} />
                            <DataRow
                                icon={CalendarDays}
                                label="Nacimiento"
                                value={member.birthdate ? formatDate(member.birthdate) : null}
                            />
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="border-b px-4 py-3">
                            <p className="text-sm font-semibold">Emergencia</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">Contacto en caso de incidencia.</p>
                        </div>
                        <div className="space-y-4 p-4">
                            <DataRow
                                icon={AlertTriangle}
                                label="Persona"
                                value={member.emergency_contact_name}
                            />
                            <DataRow
                                icon={Phone}
                                label="Telefono"
                                value={member.emergency_contact_phone}
                            />
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="border-b px-4 py-3">
                            <p className="text-sm font-semibold">Notas internas</p>
                        </div>
                        <div className="p-4">
                            <p className="whitespace-pre-line text-sm text-muted-foreground">
                                {member.notes || 'Sin notas registradas.'}
                            </p>
                        </div>
                    </div>

                    <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
                        <p className="flex items-center gap-2 font-medium text-foreground">
                            <CalendarClock className="size-4 text-primary" />
                            Registro
                        </p>
                        <p className="mt-2">
                            Alta el {formatDate(member.joined_at)}. Ficha creada el {formatDate(member.created_at)}.
                        </p>
                    </div>
                </div>
            </div>

            <Dialog open={membershipOpen} onOpenChange={setMembershipOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Nueva membresia</DialogTitle>
                        <DialogDescription>
                            Alta o renovacion con el plan y la fecha de inicio.
                        </DialogDescription>
                    </DialogHeader>
                    {plans.length === 0 ? (
                        <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                            No hay planes activos.{' '}
                            {can_manage_plans && (
                                <Link href="/app/membership-plans" className="font-medium text-primary">
                                    Crea un plan de membresia
                                </Link>
                            )}
                        </div>
                    ) : (
                        <form onSubmit={assignMembership} className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="membership_plan_id">Plan</Label>
                                <Select
                                    id="membership_plan_id"
                                    value={form.data.membership_plan_id}
                                    onChange={(event) =>
                                        form.setData('membership_plan_id', event.target.value)
                                    }
                                >
                                    {plans.map((plan) => (
                                        <option key={plan.id} value={plan.id}>
                                            {plan.name} - {formatCurrency(plan.price_cents)} / {plan.duration_days}{' '}
                                            dias
                                        </option>
                                    ))}
                                </Select>
                                {form.errors.membership_plan_id && (
                                    <p className="text-xs text-destructive">{form.errors.membership_plan_id}</p>
                                )}
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="starts_on">Fecha de inicio</Label>
                                    <Input
                                        id="starts_on"
                                        type="date"
                                        value={form.data.starts_on}
                                        onChange={(event) => form.setData('starts_on', event.target.value)}
                                    />
                                    {form.errors.starts_on && (
                                        <p className="text-xs text-destructive">{form.errors.starts_on}</p>
                                    )}
                                </div>

                                <div className="space-y-2">
                                    <Label>Fin estimado</Label>
                                    <div className="flex h-9 items-center rounded-md border bg-muted/40 px-3 text-sm">
                                        {expectedEnd ? formatDate(expectedEnd) : 'Sin fecha'}
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="notes">Notas</Label>
                                <Textarea
                                    id="notes"
                                    value={form.data.notes}
                                    onChange={(event) => form.setData('notes', event.target.value)}
                                    placeholder="Observaciones de la membresia"
                                />
                                {form.errors.notes && (
                                    <p className="text-xs text-destructive">{form.errors.notes}</p>
                                )}
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="ghost" onClick={() => setMembershipOpen(false)}>
                                    Cancelar
                                </Button>
                                <Button type="submit" disabled={form.processing}>
                                    <Plus className="size-4" />
                                    Asignar membresia
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
        </TenantLayout>
    );
}
