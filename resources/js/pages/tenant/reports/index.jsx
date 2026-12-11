import { Head } from '@inertiajs/react';
import { useState } from 'react';
import { BarChart3, Calendar, Download, FileSpreadsheet, Printer } from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function toIsoDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

export default function ReportsIndex({ filters, catalog }) {
    const [from, setFrom] = useState(filters?.from ?? toIsoDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
    const [to, setTo] = useState(filters?.to ?? toIsoDate(new Date()));
    const [category, setCategory] = useState('');

    const items = catalog ?? [];
    const categories = Array.from(new Set(items.map((item) => item.category)));
    const filtered = category ? items.filter((item) => item.category === category) : items;

    const applyPreset = (preset) => {
        const now = new Date();

        if (preset === 'today') {
            const today = toIsoDate(now);
            setFrom(today);
            setTo(today);
            return;
        }

        if (preset === 'week') {
            const start = new Date(now);
            start.setDate(now.getDate() - 6);
            setFrom(toIsoDate(start));
            setTo(toIsoDate(now));
            return;
        }

        if (preset === 'month') {
            setFrom(toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)));
            setTo(toIsoDate(now));
            return;
        }

        if (preset === 'prev_month') {
            const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            const end = new Date(now.getFullYear(), now.getMonth(), 0);
            setFrom(toIsoDate(start));
            setTo(toIsoDate(end));
            return;
        }

        if (preset === 'year') {
            setFrom(toIsoDate(new Date(now.getFullYear(), 0, 1)));
            setTo(toIsoDate(now));
        }
    };

    const buildUrl = (type, format, download = false) => {
        const params = new URLSearchParams({
            type,
            format,
            from,
            to,
        });

        if (download) {
            params.set('download', '1');
        }

        return `/app/reports/export?${params.toString()}`;
    };

    return (
        <TenantLayout>
            <Head title="Reportes" />

            <PageHeader
                icon={BarChart3}
                eyebrow="Exportación"
                title="Reportes"
                description="Selecciona el rango de fechas y exporta cada reporte en Excel o PDF en formato limpio blanco y negro."
            />

            <div className="mt-5 flex flex-wrap items-end justify-between gap-3 rounded-xl border bg-card p-4">
                <div className="flex flex-wrap items-end gap-3">
                    <div className="space-y-1">
                        <Label htmlFor="report-from" className="text-xs text-muted-foreground">
                            Desde
                        </Label>
                        <Input
                            id="report-from"
                            type="date"
                            value={from}
                            onChange={(event) => setFrom(event.target.value)}
                            className="w-40"
                        />
                    </div>
                    <div className="space-y-1">
                        <Label htmlFor="report-to" className="text-xs text-muted-foreground">
                            Hasta
                        </Label>
                        <Input
                            id="report-to"
                            type="date"
                            value={to}
                            onChange={(event) => setTo(event.target.value)}
                            className="w-40"
                        />
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                    {[
                        { id: 'today', label: 'Hoy' },
                        { id: 'week', label: 'Últimos 7 días' },
                        { id: 'month', label: 'Este mes' },
                        { id: 'prev_month', label: 'Mes anterior' },
                        { id: 'year', label: 'Este año' },
                    ].map((preset) => (
                        <Button
                            key={preset.id}
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => applyPreset(preset.id)}
                        >
                            <Calendar className="size-3.5" />
                            {preset.label}
                        </Button>
                    ))}
                </div>
            </div>

            {categories.length > 1 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                    <button
                        type="button"
                        onClick={() => setCategory('')}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                            category === ''
                                ? 'border-foreground bg-foreground text-background'
                                : 'bg-card text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        Todos ({items.length})
                    </button>
                    {categories.map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => setCategory(cat)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                                category === cat
                                    ? 'border-foreground bg-foreground text-background'
                                    : 'bg-card text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>
            )}

            <div className="mt-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">
                        Rango seleccionado: <strong className="text-foreground">{from}</strong> al{' '}
                        <strong className="text-foreground">{to}</strong>
                    </p>
                    <Badge variant="outline">{filtered.length} reportes</Badge>
                </div>

                {filtered.length === 0 ? (
                    <div className="rounded-xl border bg-card p-4">
                        <EmptyState
                            icon={BarChart3}
                            title="Sin reportes disponibles"
                            description="No tienes módulos habilitados para exportar reportes."
                        />
                    </div>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {filtered.map((item) => (
                            <div
                                key={item.key}
                                className="flex flex-col justify-between rounded-xl border bg-card p-5 transition-colors hover:border-foreground/25"
                            >
                                <div>
                                    <div className="flex items-start justify-between gap-2">
                                        <p className="text-sm font-semibold text-foreground">{item.title}</p>
                                        <Badge variant="outline" className="shrink-0">
                                            {item.category}
                                        </Badge>
                                    </div>
                                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                                        {item.description}
                                    </p>
                                </div>

                                <div className="mt-5 flex items-center justify-between border-t pt-3">
                                    <span className="text-[11px] text-muted-foreground">Excel / PDF A4</span>
                                    <div className="flex items-center gap-1.5">
                                        <Button variant="outline" size="icon" asChild>
                                            <a
                                                href={buildUrl(item.key, 'excel')}
                                                aria-label={`Exportar ${item.title} en Excel`}
                                                title="Exportar Excel (.xlsx)"
                                            >
                                                <FileSpreadsheet className="size-4" />
                                            </a>
                                        </Button>
                                        <Button variant="outline" size="icon" asChild>
                                            <a
                                                href={buildUrl(item.key, 'pdf')}
                                                target="_blank"
                                                rel="noreferrer"
                                                aria-label={`Ver o imprimir ${item.title} en PDF`}
                                                title="Ver / Imprimir PDF A4"
                                            >
                                                <Printer className="size-4" />
                                            </a>
                                        </Button>
                                        <Button variant="outline" size="icon" asChild>
                                            <a
                                                href={buildUrl(item.key, 'pdf', true)}
                                                download
                                                aria-label={`Descargar ${item.title} en PDF`}
                                                title="Descargar PDF A4"
                                            >
                                                <Download className="size-4" />
                                            </a>
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </TenantLayout>
    );
}
