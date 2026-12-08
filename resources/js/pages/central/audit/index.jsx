import { Head } from '@inertiajs/react';
import { ScrollText, ShieldCheck } from 'lucide-react';
import { CentralLayout } from '@/layouts/central-layout';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';

export default function AuditIndex({ logs }) {
    return (
        <CentralLayout>
            <Head title="Auditoria" />

            <PageHeader
                icon={ShieldCheck}
                eyebrow="Trazabilidad"
                title="Auditoria"
                description="Registro de las acciones sensibles del superadministrador y de los accesos a los tenants."
            />

            <div className="mt-6 overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div>
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <ScrollText className="size-4 text-primary" />
                            Ultimos eventos
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Se muestran los 100 eventos mas recientes.
                        </p>
                    </div>
                    <Badge variant="outline">{logs.length} eventos</Badge>
                </div>

                {logs.length === 0 ? (
                    <div className="p-4">
                        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                            Sin eventos registrados.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto px-4 py-3">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <th className="pb-3 pr-4 font-medium">Fecha</th>
                                    <th className="pb-3 pr-4 font-medium">Accion</th>
                                    <th className="pb-3 pr-4 font-medium">Actor</th>
                                    <th className="pb-3 pr-4 font-medium">Cliente</th>
                                    <th className="pb-3 font-medium">Detalle</th>
                                </tr>
                            </thead>
                            <tbody>
                                {logs.map((log) => (
                                    <tr key={log.id} className="border-b last:border-0">
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {new Date(log.created_at).toLocaleString('es')}
                                        </td>
                                        <td className="py-3 pr-4 font-medium">{log.action.replaceAll('.', ' ')}</td>
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {log.actor?.name ?? 'Sistema'}
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {log.tenant?.name ?? 'Plataforma'}
                                        </td>
                                        <td className="max-w-xs truncate py-3 font-mono text-xs text-muted-foreground">
                                            {log.metadata && Object.keys(log.metadata).length > 0
                                                ? JSON.stringify(log.metadata)
                                                : 'Sin detalle'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </CentralLayout>
    );
}
