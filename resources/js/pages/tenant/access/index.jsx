import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
    ArrowLeftRight,
    Camera,
    CheckCircle2,
    Download,
    DoorOpen,
    KeyRound,
    LogIn,
    LogOut,
    QrCode,
    Search,
    ShieldAlert,
    UserCheck,
    Users,
    X,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
import { AccessResultBadge } from '@/components/class-status-badge';
import { EmptyState } from '@/components/empty-state';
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
import { Label } from '@/components/ui/label';
import { formatDate, formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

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

function MemberQrDialog({ member, onClose }) {
    const [dataUrl, setDataUrl] = useState('');

    useEffect(() => {
        if (!member) {
            setDataUrl('');
            return;
        }

        let active = true;

        QRCode.toDataURL(member.qr_code, {
            width: 280,
            margin: 2,
            color: { dark: '#111827', light: '#ffffff' },
        }).then((url) => {
            if (active) {
                setDataUrl(url);
            }
        });

        return () => {
            active = false;
        };
    }, [member]);

    return (
        <Dialog open={Boolean(member)} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-sm">
                <DialogHeader>
                    <DialogTitle>Carnet QR del cliente</DialogTitle>
                    <DialogDescription>
                        {member?.full_name} · {member?.document_number}
                    </DialogDescription>
                </DialogHeader>

                <div className="flex flex-col items-center gap-3 py-2">
                    {dataUrl ? (
                        <div className="rounded-xl border bg-white p-3 shadow-xs">
                            <img src={dataUrl} alt={`QR de ${member?.full_name}`} className="size-56" />
                        </div>
                    ) : (
                        <div className="flex size-56 items-center justify-center rounded-xl border bg-muted/40 text-xs text-muted-foreground">
                            Generando QR...
                        </div>
                    )}
                    <p className="font-mono text-xs text-muted-foreground">{member?.qr_code}</p>
                </div>

                <DialogFooter className="gap-2 sm:justify-between">
                    <Button type="button" variant="ghost" onClick={onClose}>
                        Cerrar
                    </Button>
                    {dataUrl && (
                        <Button asChild>
                            <a href={dataUrl} download={`qr-${member?.document_number ?? 'cliente'}.png`}>
                                <Download className="size-4" />
                                Descargar PNG
                            </a>
                        </Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function CameraScannerDialog({ open, onClose, onDetected }) {
    const videoRef = useRef(null);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!open) {
            return;
        }

        let stream = null;
        let frameId = null;
        let stopped = false;

        const start = async () => {
            setError('');

            if (typeof window === 'undefined' || !('BarcodeDetector' in window)) {
                setError(
                    'Tu navegador no soporta lectura QR directa por camara. Usa un lector QR USB/Bluetooth o escribe el DNI en el campo rapido.',
                );
                return;
            }

            if (!navigator.mediaDevices?.getUserMedia) {
                setError('No se pudo acceder a la camara en este dispositivo.');
                return;
            }

            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: 'environment' },
                });

                if (stopped) {
                    stream.getTracks().forEach((track) => track.stop());
                    return;
                }

                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    await videoRef.current.play();
                }

                const detector = new window.BarcodeDetector({ formats: ['qr_code'] });

                const scan = async () => {
                    if (stopped) {
                        return;
                    }

                    if (videoRef.current && videoRef.current.readyState >= 2) {
                        try {
                            const codes = await detector.detect(videoRef.current);

                            if (codes.length > 0 && codes[0].rawValue) {
                                stopped = true;
                                onDetected(codes[0].rawValue);
                                onClose();
                                return;
                            }
                        } catch {
                        }
                    }

                    frameId = window.requestAnimationFrame(scan);
                };

                frameId = window.requestAnimationFrame(scan);
            } catch {
                setError('Permiso de camara denegado o camara no disponible.');
            }
        };

        start();

        return () => {
            stopped = true;
            if (frameId) {
                window.cancelAnimationFrame(frameId);
            }
            if (stream) {
                stream.getTracks().forEach((track) => track.stop());
            }
        };
    }, [open, onClose, onDetected]);

    return (
        <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Escanear QR con camara</DialogTitle>
                    <DialogDescription>Apunta el carnet QR del cliente frente a la camara.</DialogDescription>
                </DialogHeader>

                {error ? (
                    <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
                        {error}
                    </div>
                ) : (
                    <div className="relative overflow-hidden rounded-xl border bg-black">
                        <video ref={videoRef} playsInline muted className="aspect-video w-full object-cover" />
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <div className="size-44 rounded-2xl border-2 border-primary/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                        </div>
                    </div>
                )}

                <DialogFooter>
                    <Button type="button" variant="outline" onClick={onClose}>
                        Cerrar
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export default function AccessIndex({
    logs,
    members,
    filters,
    stats,
    can_manage_access,
    can_view_classes,
}) {
    const [date, setDate] = useState(filters.date ?? '');
    const [search, setSearch] = useState(filters.search ?? '');
    const [scanInput, setScanInput] = useState('');
    const [directionMode, setDirectionMode] = useState('auto');
    const [submitting, setSubmitting] = useState(false);
    const [scanError, setScanError] = useState('');
    const [qrMember, setQrMember] = useState(null);
    const [cameraOpen, setCameraOpen] = useState(false);
    const scanInputRef = useRef(null);

    useEffect(() => {
        setDate(filters.date ?? '');
        setSearch(filters.search ?? '');
    }, [filters.date, filters.search]);

    const insideMembers = useMemo(() => members.filter((member) => member.is_inside), [members]);

    const matchedMembers = useMemo(() => {
        const needle = scanInput.trim().toLowerCase().replace(/^pulso:/, '');

        if (!needle) {
            return [];
        }

        return members
            .filter(
                (member) =>
                    member.full_name.toLowerCase().includes(needle) ||
                    member.document_number.toLowerCase().includes(needle),
            )
            .slice(0, 6);
    }, [members, scanInput]);

    const applyFilters = (overrides = {}) => {
        router.get(
            '/app/access',
            {
                date: overrides.date ?? date,
                search: overrides.search ?? (search || undefined),
            },
            { preserveState: true, replace: true },
        );
    };

    const registerCheckIn = ({ memberId = null, code = null, direction = directionMode, method = 'manual' }) => {
        if (submitting) {
            return;
        }

        setSubmitting(true);
        setScanError('');

        router.post(
            '/app/access',
            {
                member_id: memberId,
                code,
                direction,
                method,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setScanInput('');
                    scanInputRef.current?.focus();
                },
                onError: (errors) => {
                    setScanError(errors.code || errors.member_id || 'No se pudo registrar la asistencia.');
                },
                onFinish: () => setSubmitting(false),
            },
        );
    };

    const handleScanSubmit = (event) => {
        event.preventDefault();
        const trimmed = scanInput.trim();

        if (!trimmed) {
            return;
        }

        const isQrPayload = /^pulso:/i.test(trimmed);

        if (matchedMembers.length === 1) {
            registerCheckIn({
                memberId: matchedMembers[0].id,
                direction: directionMode,
                method: isQrPayload ? 'qr' : 'manual',
            });
            return;
        }

        registerCheckIn({
            code: trimmed,
            direction: directionMode,
            method: isQrPayload ? 'qr' : 'manual',
        });
    };

    return (
        <TenantLayout>
            <Head title="Control de asistencia" />

            <PageHeader
                icon={KeyRound}
                eyebrow="Operacion y asistencia"
                title="Control de asistencia"
                description="Marca entradas y salidas en un segundo escaneando el QR, escribiendo el DNI o haciendo clic sobre el cliente."
                actions={
                    <>
                        {can_view_classes && (
                            <Button variant="outline" asChild>
                                <Link href="/app/classes">
                                    <DoorOpen className="size-4" />
                                    Agenda de clases
                                </Link>
                            </Button>
                        )}
                        <Button variant="outline" asChild>
                            <Link href="/app/members">
                                <Users className="size-4" />
                                Clientes
                            </Link>
                        </Button>
                    </>
                }
            />

            {can_manage_access && (
                <div className="mt-6 rounded-xl border bg-card p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <QrCode className="size-4" />
                            </div>
                            <div>
                                <p className="text-sm font-semibold">Marcacion rapida (QR o DNI)</p>
                                <p className="text-xs text-muted-foreground">
                                    Escanea con lector USB/camara o busca por nombre y presiona Enter.
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex rounded-lg border bg-muted/40 p-0.5 text-xs">
                                {[
                                    { value: 'auto', label: 'Auto' },
                                    { value: 'in', label: 'Entrada' },
                                    { value: 'out', label: 'Salida' },
                                ].map((mode) => (
                                    <button
                                        key={mode.value}
                                        type="button"
                                        onClick={() => setDirectionMode(mode.value)}
                                        className={cn(
                                            'rounded-md px-2.5 py-1 font-medium transition-colors',
                                            directionMode === mode.value
                                                ? 'bg-background text-foreground shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        {mode.label}
                                    </button>
                                ))}
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setCameraOpen(true)}
                            >
                                <Camera className="size-4" />
                                Camara QR
                            </Button>
                        </div>
                    </div>

                    <form onSubmit={handleScanSubmit} className="mt-3 flex flex-wrap gap-2">
                        <div className="relative min-w-60 flex-1">
                            <QrCode className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                ref={scanInputRef}
                                autoFocus
                                value={scanInput}
                                onChange={(event) => {
                                    setScanInput(event.target.value);
                                    setScanError('');
                                }}
                                placeholder="Escanea el codigo QR o escribe DNI / nombre del cliente..."
                                className="h-10 pl-9 pr-9 text-sm"
                            />
                            {scanInput && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setScanInput('');
                                        setScanError('');
                                        scanInputRef.current?.focus();
                                    }}
                                    aria-label="Limpiar"
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                >
                                    <X className="size-4" />
                                </button>
                            )}
                        </div>
                        <Button type="submit" disabled={submitting || !scanInput.trim()} className="h-10">
                            <UserCheck className="size-4" />
                            Marcar
                        </Button>
                    </form>

                    {scanError && <p className="mt-2 text-xs text-destructive">{scanError}</p>}

                    {matchedMembers.length > 0 && (
                        <div className="mt-3 divide-y rounded-lg border bg-background">
                            {matchedMembers.map((member) => {
                                const nextDirection =
                                    directionMode === 'auto'
                                        ? member.is_inside
                                            ? 'out'
                                            : 'in'
                                        : directionMode;

                                return (
                                    <div
                                        key={member.id}
                                        className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="text-sm font-medium">{member.full_name}</p>
                                                <span className="text-xs text-muted-foreground">
                                                    {member.document_number}
                                                </span>
                                                {member.is_inside && (
                                                    <Badge variant="success">En sala</Badge>
                                                )}
                                                {!member.has_active_membership && (
                                                    <Badge variant="destructive">Sin membresia</Badge>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => setQrMember(member)}
                                                aria-label={`Ver QR de ${member.full_name}`}
                                                title="Ver carnet QR"
                                            >
                                                <QrCode className="size-4" />
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={nextDirection === 'out' ? 'outline' : 'default'}
                                                disabled={submitting}
                                                onClick={() =>
                                                    registerCheckIn({
                                                        memberId: member.id,
                                                        direction: nextDirection,
                                                        method: 'manual',
                                                    })
                                                }
                                            >
                                                {nextDirection === 'out' ? (
                                                    <>
                                                        <LogOut className="size-3.5" />
                                                        Marcar salida
                                                    </>
                                                ) : (
                                                    <>
                                                        <LogIn className="size-3.5" />
                                                        Marcar entrada
                                                    </>
                                                )}
                                            </Button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {insideMembers.length > 0 && (
                        <div className="mt-3 border-t pt-3">
                            <p className="mb-2 text-xs font-medium text-muted-foreground">
                                En el gimnasio ahora ({insideMembers.length}) · clic para marcar salida rapida:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {insideMembers.slice(0, 12).map((member) => (
                                    <button
                                        key={member.id}
                                        type="button"
                                        disabled={submitting}
                                        onClick={() =>
                                            registerCheckIn({
                                                memberId: member.id,
                                                direction: 'out',
                                                method: 'manual',
                                            })
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-full border bg-muted/40 px-2.5 py-1 text-xs font-medium transition-colors hover:border-primary/40 hover:bg-accent"
                                    >
                                        <span className="size-1.5 rounded-full bg-emerald-500" />
                                        <span>{member.full_name}</span>
                                        <LogOut className="size-3 text-muted-foreground" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            <MetricStrip
                className="mt-4"
                items={[
                    {
                        icon: Users,
                        label: 'En sala ahora',
                        value: stats.inside_count,
                        detail: 'Clientes dentro del gimnasio',
                        tone: 'primary',
                    },
                    {
                        icon: UserCheck,
                        label: 'Asistencias del dia',
                        value: stats.total,
                        detail: `${stats.unique_members} clientes distintos · ${formatDate(filters.date)}`,
                    },
                    {
                        icon: CheckCircle2,
                        label: 'Permitidos',
                        value: stats.granted,
                        detail: 'Con membresia vigente',
                        tone: 'success',
                    },
                    {
                        icon: ShieldAlert,
                        label: 'Denegados',
                        value: stats.denied,
                        detail: 'Sin membresia o inactivos',
                        tone: 'danger',
                    },
                ]}
            />

            <div className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3">
                <div className="space-y-1.5">
                    <Label htmlFor="access-date">Fecha</Label>
                    <Input
                        id="access-date"
                        type="date"
                        value={date}
                        onChange={(event) => {
                            setDate(event.target.value);
                            applyFilters({ date: event.target.value });
                        }}
                        className="w-full sm:w-44"
                    />
                </div>
                <form
                    className="relative min-w-52 flex-1"
                    onSubmit={(event) => {
                        event.preventDefault();
                        applyFilters();
                    }}
                >
                    <Label htmlFor="access-search" className="mb-1.5 block">
                        Filtrar historial por cliente
                    </Label>
                    <Search className="pointer-events-none absolute bottom-2.5 left-3 size-4 text-muted-foreground" />
                    <Input
                        id="access-search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Nombre o documento"
                        className="pl-9"
                    />
                </form>
                <Button type="button" variant="outline" onClick={() => applyFilters()}>
                    Filtrar
                </Button>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div>
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <ArrowLeftRight className="size-4 text-primary" />
                            Historial de asistencia
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {logs.total} registros en la fecha seleccionada.
                        </p>
                    </div>
                    <Badge variant="outline">{logs.data.length} en esta pagina</Badge>
                </div>

                {logs.data.length === 0 ? (
                    <div className="p-4">
                        <EmptyState
                            icon={ArrowLeftRight}
                            title="No hay asistencias registradas"
                            description={
                                can_manage_access
                                    ? 'Escanea un codigo QR o busca un cliente arriba para marcar su entrada.'
                                    : 'Las asistencias del dia apareceran aqui.'
                            }
                        />
                    </div>
                ) : (
                    <div className="overflow-x-auto px-4 py-3">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <th className="pb-3 pr-4 font-medium">Hora</th>
                                    <th className="pb-3 pr-4 font-medium">Cliente</th>
                                    <th className="pb-3 pr-4 font-medium">Tipo</th>
                                    <th className="pb-3 pr-4 font-medium">Metodo</th>
                                    <th className="pb-3 pr-4 font-medium">Resultado</th>
                                    <th className="pb-3 pr-4 font-medium">Clase</th>
                                    <th className="pb-3 text-right font-medium">QR</th>
                                </tr>
                            </thead>
                            <tbody>
                                {logs.data.map((log) => (
                                    <tr key={log.id} className="border-b last:border-0">
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {formatDateTime(log.checked_in_at)}
                                        </td>
                                        <td className="py-3 pr-4">
                                            <p className="font-medium">{log.member.full_name}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {log.member.document_number}
                                            </p>
                                        </td>
                                        <td className="py-3 pr-4">
                                            <Badge variant="outline">{log.direction_label}</Badge>
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">{log.method_label}</td>
                                        <td className="py-3 pr-4">
                                            <AccessResultBadge granted={log.granted} />
                                            {log.reason && (
                                                <p className="mt-1 text-xs text-muted-foreground">{log.reason}</p>
                                            )}
                                        </td>
                                        <td className="py-3 pr-4 text-muted-foreground">
                                            {log.class_name || 'Libre'}
                                        </td>
                                        <td className="py-3 text-right">
                                            {log.member?.document_number && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() =>
                                                        setQrMember({
                                                            ...log.member,
                                                            qr_code: `PULSO:${log.member.document_number}`,
                                                        })
                                                    }
                                                    aria-label={`Ver QR de ${log.member.full_name}`}
                                                >
                                                    <QrCode className="size-4" />
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="px-4 pb-3">
                    <Pagination links={logs.links} />
                </div>
            </div>

            <MemberQrDialog member={qrMember} onClose={() => setQrMember(null)} />

            <CameraScannerDialog
                open={cameraOpen}
                onClose={() => setCameraOpen(false)}
                onDetected={(rawValue) => {
                    registerCheckIn({
                        code: rawValue,
                        direction: directionMode,
                        method: 'qr',
                    });
                }}
            />
        </TenantLayout>
    );
}
