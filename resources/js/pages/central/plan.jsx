import { Head } from '@inertiajs/react';
import { CalendarClock, Check, Circle, Layers, ShieldCheck } from 'lucide-react';
import { CentralLayout } from '@/layouts/central-layout';
import { useTheme } from '@/components/theme-provider';
import { MetricStrip } from '@/components/metric-strip';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';

const statusMap = {
    completed: { label: 'Completada', variant: 'success', progress: 100 },
    in_progress: { label: 'En curso', variant: 'default', progress: 72 },
    next: { label: 'Siguiente', variant: 'secondary', progress: 10 },
    planned: { label: 'Planificada', variant: 'outline', progress: 0 },
};

export default function CentralPlan({ phases }) {
    const { resolvedTheme } = useTheme();
    const completed = phases.filter((phase) => phase.status === 'completed').length;
    const progress = Math.round((completed / phases.length) * 100);
    const current =
        phases.find((phase) => phase.status === 'in_progress') ??
        phases.find((phase) => phase.status === 'next') ??
        phases[phases.length - 1];

    return (
        <CentralLayout>
            <Head title="Plan de fases" />

            <PageHeader
                icon={Layers}
                eyebrow="Plan de construcción"
                title="Fases del producto"
                description="Nueve entregables cortos. Cada fase tiene alcance, criterio de aceptación y dependencias."
            />

            <MetricStrip
                className="mt-6"
                items={[
                    {
                        icon: Layers,
                        label: current.status === 'in_progress' ? 'Fase actual' : 'Siguiente fase',
                        value: current.number,
                        detail: current.name,
                    },
                    {
                        icon: Check,
                        label: 'Progreso',
                        value: `${progress}%`,
                        detail: `${completed} de ${phases.length} fases completadas`,
                        tone: 'success',
                    },
                    {
                        icon: ShieldCheck,
                        label: 'Fases totales',
                        value: phases.length,
                        detail: 'Plan del MVP',
                    },
                    {
                        icon: Check,
                        label: 'Tema',
                        value: resolvedTheme === 'dark' ? 'Oscuro' : 'Claro',
                        detail: 'Cambio instantaneo y persistente',
                    },
                ]}
            />

            <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div>
                        <p className="text-sm font-semibold">Hoja de ruta</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Entregables ordenados por dependencia.
                        </p>
                    </div>
                    <Badge variant="outline">{phases.length} fases</Badge>
                </div>

                <div className="divide-y">
                    {phases.map((phase) => {
                        const status = statusMap[phase.status] ?? statusMap.planned;
                        const done = phase.status === 'completed' || phase.status === 'in_progress';

                        return (
                            <div key={phase.id} className="px-4 py-4">
                                <div className="flex flex-wrap items-start gap-4">
                                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-muted/50 font-mono text-sm font-semibold text-primary">
                                        {phase.number}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="font-medium">{phase.name}</p>
                                            <Badge variant={status.variant}>{status.label}</Badge>
                                        </div>
                                        <p className="mt-0.5 text-xs text-muted-foreground">{phase.description}</p>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                        <CalendarClock className="size-3.5" />
                                        {phase.duration}
                                    </div>
                                </div>

                                <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 pl-14">
                                    {phase.items.map((item) => (
                                        <li
                                            key={item}
                                            className="flex items-center gap-1.5 text-sm text-muted-foreground"
                                        >
                                            {done ? (
                                                <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                                            ) : (
                                                <Circle className="size-3.5 text-muted-foreground/50" />
                                            )}
                                            {item}
                                        </li>
                                    ))}
                                </ul>

                                <div className="mt-3 flex items-center gap-3 pl-14">
                                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                                        <div
                                            className="h-full rounded-full bg-primary transition-all"
                                            style={{ width: `${status.progress}%` }}
                                        />
                                    </div>
                                    <span className="text-xs text-muted-foreground">{status.progress}%</span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </CentralLayout>
    );
}
