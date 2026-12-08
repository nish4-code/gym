import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Save } from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PlanFields } from './plan-fields';

export default function MembershipPlanEdit({ plan }) {
    const form = useForm({
        name: plan.name,
        description: plan.description ?? '',
        price: (plan.price_cents / 100).toFixed(2),
        duration_days: String(plan.duration_days),
        is_active: plan.is_active,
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

        form.patch(`/app/membership-plans/${plan.id}`);
    };

    return (
        <TenantLayout>
            <Head title={`Editar ${plan.name}`} />

            <section>
                <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2">
                    <Link href="/app/membership-plans">
                        <ArrowLeft className="size-4" />
                        Volver a planes
                    </Link>
                </Button>
                <Badge variant="secondary" className="mb-3">
                    Edicion de plan
                </Badge>
                <h1 className="text-3xl font-semibold tracking-tight">{plan.name}</h1>
                <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                    Los cambios aplican a las nuevas membresias. Las ya asignadas conservan su precio y duracion.
                </p>
            </section>

            <form onSubmit={submit} className="mt-6 grid gap-4 xl:grid-cols-3">
                <div className="xl:col-span-2">
                    <PlanFields form={form} />
                </div>

                <div className="space-y-4">
                    <Card>
                        <CardContent className="pt-6 text-sm text-muted-foreground">
                            <p className="font-medium text-foreground">Historial intacto</p>
                            <p className="mt-2">
                                Cada membresia guarda una copia del precio y las fechas con las que fue asignada.
                            </p>
                        </CardContent>
                    </Card>

                    <Button type="submit" className="w-full" disabled={form.processing}>
                        <Save className="size-4" />
                        Guardar cambios
                    </Button>
                </div>
            </form>
        </TenantLayout>
    );
}
