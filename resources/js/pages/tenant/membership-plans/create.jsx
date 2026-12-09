import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Save } from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PlanFields } from './plan-fields';

export default function MembershipPlanCreate() {
    const form = useForm({
        name: '',
        description: '',
        price: '',
        duration_days: '30',
        is_active: true,
    });

    const submit = (event) => {
        event.preventDefault();

        form.transform((data) => ({
            name: data.name,
            description: data.description,
            price_cents: Math.round(Number(data.price || 0) * 100),
            duration_days: Number(data.duration_days || 0),
            is_active: data.is_active,
        }));

        form.post('/app/membership-plans');
    };

    return (
        <TenantLayout>
            <Head title="Nuevo plan de membresía" />

            <section>
                <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2">
                    <Link href="/app/membership-plans">
                        <ArrowLeft className="size-4" />
                        Volver a planes
                    </Link>
                </Button>
                <Badge variant="secondary" className="mb-3">
                    Nuevo plan
                </Badge>
                <h1 className="text-3xl font-semibold tracking-tight">Nuevo plan de membresía</h1>
                <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                    El plan define el precio y los días que se suman al asignar una membresía a un socio.
                </p>
            </section>

            <form onSubmit={submit} className="mt-6 grid gap-4 xl:grid-cols-3">
                <div className="xl:col-span-2">
                    <PlanFields form={form} />
                </div>

                <div className="space-y-4">
                    <Card>
                        <CardContent className="pt-6 text-sm text-muted-foreground">
                            <p className="font-medium text-foreground">Como funciona</p>
                            <p className="mt-2">
                                Al asignar este plan, la membresía empieza en la fecha elegida y vence segun la
                                duración configurada.
                            </p>
                        </CardContent>
                    </Card>

                    <Button type="submit" className="w-full" disabled={form.processing}>
                        <Save className="size-4" />
                        Crear plan
                    </Button>
                </div>
            </form>
        </TenantLayout>
    );
}
