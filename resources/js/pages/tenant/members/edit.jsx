import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Eye, Save } from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { MemberStatusBadge } from '@/components/member-status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDate } from '@/lib/format';
import { MemberFields } from './member-fields';

export default function MemberEdit({ member, statuses, documentTypes }) {
    const form = useForm({
        first_name: member.first_name,
        last_name: member.last_name,
        document_type: member.document_type,
        document_number: member.document_number,
        email: member.email ?? '',
        phone: member.phone ?? '',
        birthdate: member.birthdate ?? '',
        gender: member.gender ?? 'unspecified',
        address: member.address ?? '',
        emergency_contact_name: member.emergency_contact_name ?? '',
        emergency_contact_phone: member.emergency_contact_phone ?? '',
        notes: member.notes ?? '',
        status: member.status,
        joined_at: member.joined_at,
    });

    const submit = (event) => {
        event.preventDefault();
        form.patch(`/app/members/${member.id}`);
    };

    return (
        <TenantLayout>
            <Head title={`Editar ${member.full_name}`} />

            <section>
                <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2">
                    <Link href={`/app/members/${member.id}`}>
                        <ArrowLeft className="size-4" />
                        Volver a la ficha
                    </Link>
                </Button>
                <Badge variant="secondary" className="mb-3">
                    Edición de socio
                </Badge>
                <h1 className="text-3xl font-semibold tracking-tight">{member.full_name}</h1>
                <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                    Actualiza los datos personales, de contacto y el estado del socio.
                </p>
            </section>

            <form onSubmit={submit} className="mt-6 grid gap-4 xl:grid-cols-3">
                <div className="xl:col-span-2">
                    <MemberFields form={form} statuses={statuses} documentTypes={documentTypes} />
                </div>

                <div className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Resumen</CardTitle>
                            <CardDescription>Datos clave del registro.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3 text-sm">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground">Estado</span>
                                <MemberStatusBadge
                                    status={form.data.status}
                                    label={statuses.find((status) => status.value === form.data.status)?.label}
                                />
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground">Documento</span>
                                <span className="font-medium">{form.data.document_number}</span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground">Alta</span>
                                <span className="font-medium">{formatDate(form.data.joined_at)}</span>
                            </div>
                        </CardContent>
                    </Card>

                    <Button type="submit" className="w-full" disabled={form.processing}>
                        <Save className="size-4" />
                        Guardar cambios
                    </Button>

                    <Button type="button" variant="outline" className="w-full" asChild>
                        <Link href={`/app/members/${member.id}`}>
                            <Eye className="size-4" />
                            Ver ficha completa
                        </Link>
                    </Button>
                </div>
            </form>
        </TenantLayout>
    );
}
