import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { MemberFields } from './member-fields';

export default function MemberCreate({ plans, statuses, documentTypes, usage, today }) {
    const form = useForm({
        first_name: '',
        last_name: '',
        document_type: 'dni',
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

    const submit = (event) => {
        event.preventDefault();
        form.post('/app/members');
    };

    return (
        <TenantLayout>
            <Head title="Nuevo socio" />

            <section>
                <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2">
                    <Link href="/app/members">
                        <ArrowLeft className="size-4" />
                        Volver a socios
                    </Link>
                </Button>
                <Badge variant="secondary" className="mb-3">
                    Alta de socio
                </Badge>
                <h1 className="text-3xl font-semibold tracking-tight">Nuevo socio</h1>
                <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                    Registra los datos del socio y, si lo deseas, asigna su primera membresía en el mismo alta.
                </p>
            </section>

            <form onSubmit={submit} className="mt-6 grid gap-4 xl:grid-cols-3">
                <div className="space-y-4 xl:col-span-2">
                    <MemberFields form={form} statuses={statuses} documentTypes={documentTypes} />
                </div>

                <div className="space-y-4">
                    <MemberFields
                        form={form}
                        statuses={statuses}
                        documentTypes={documentTypes}
                        compact
                        plans={plans}
                        today={today}
                        showMembership
                        membershipOnly
                    />
                </div>

                <Card className="xl:col-span-3">
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-6">
                        <p className="text-sm text-muted-foreground">
                            {usage.total} de {usage.limit ?? 'ilimitados'} socios registrados en el plan actual.
                        </p>
                        <Button type="submit" disabled={form.processing}>
                            <UserPlus className="size-4" />
                            Registrar socio
                        </Button>
                    </CardContent>
                </Card>
            </form>
        </TenantLayout>
    );
}
