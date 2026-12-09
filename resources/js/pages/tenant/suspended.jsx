import { Head, Link, usePage } from '@inertiajs/react';
import { Building2, Dumbbell, ShieldAlert } from 'lucide-react';
import { StatusBadge } from '@/components/status-badge';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function TenantSuspended({ tenant }) {
    const { centralDomain } = usePage().props;
    const port = window.location.port ? `:${window.location.port}` : '';
    const centralUrl = `${window.location.protocol}//${centralDomain}${port}/central/login`;

    return (
        <>
            <Head title="Sistema no disponible" />
            <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
                <div className="surface-grid pointer-events-none absolute inset-0 opacity-40" />
                <div className="absolute right-4 top-4">
                    <ThemeToggle />
                </div>

                <Card className="relative w-full max-w-md">
                    <CardHeader className="items-center text-center">
                        <div className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                            <Dumbbell className="size-6" />
                        </div>
                        <CardTitle className="mt-3 text-xl">{tenant?.name ?? 'Gimnasio'}</CardTitle>
                        <CardDescription>El sistema de este cliente no esta disponible.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="flex items-center justify-center">
                            <StatusBadge status={tenant?.status} />
                        </div>
                        <div className="flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
                            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                            <span>
                                El acceso esta bloqueado porque el tenant no se encuentra activo. Contacta al
                                superadministrador de la plataforma.
                            </span>
                        </div>
                        <Button variant="outline" className="w-full" asChild>
                            <Link href={centralUrl}>
                                <Building2 className="size-4" />
                                Ir al panel central
                            </Link>
                        </Button>
                    </CardContent>
                </Card>
            </div>
        </>
    );
}
