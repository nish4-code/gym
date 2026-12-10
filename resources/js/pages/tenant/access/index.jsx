import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
    ArrowLeftRight,
    CalendarClock,
    Camera,
    CheckCircle2,
    Clock,
    Download,
    DoorOpen,
    IdCard,
    KeyRound,
    LoaderCircle,
    LogIn,
    LogOut,
    QrCode,
    Search,
    SearchX,
    ShieldAlert,
    UserCheck,
    Users,
    X,
} from 'lucide-react';
import { useDebouncedSearch } from '@/hooks/use-debounce';
import { useMemberLookup } from '@/hooks/use-member-lookup';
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
    const onCloseRef = useRef(onClose);
    const onDetectedRef = useRef(onDetected);
    const [error, setError] = useState('');

    useEffect(() => {
        onCloseRef.current = onClose;
        onDetectedRef.current = onDetected;
    }, [onClose, onDetected]);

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
                    'Tu navegador no soporta lectura QR directa por camara. Usa un lector QR USB/Bluetooth o escribe el DNI en el campo rápido.',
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
                                onDetectedRef.current(codes[0].rawValue);
                                onCloseRef.current();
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
    }, [open]);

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

function ResultRow({ member, active, directionMode, submitting, onRegister, onShowQr, onHover }) {
    const nextDirection = directionMode === 'auto' ? (member.is_inside ? 'out' : 'in') : directionMode;
    const membership = member.membership;

    return (
        <div
            onMouseEnter={onHover}
            className={cn(
                'flex flex-col gap-3 px-3 py-3 transition-colors sm:flex-row sm:items-center sm:justify-between',
                active && 'bg-primary/5',
            )}
        >
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {member.access_code && (
                        <span className="inline-flex items-center rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-xs font-semibold text-primary">
                            #{member.access_code}
                        </span>
                    )}
                    <p className="text-sm font-semibold">{member.full_name}</p>
                    <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs">
                        <IdCard className="size-3 text-muted-foreground" />
                        {member.document_number}
                    </span>
                    {member.is_inside && <Badge variant="success">En sala</Badge>}
                    {!member.is_active && <Badge variant="warning">{member.status_label}</Badge>}
                    {!member.has_active_membership && <Badge variant="destructive">Sin membresía</Badge>}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {membership ? (
                        <span className="inline-flex items-center gap-1">
                            <CalendarClock className="size-3" />
                            {membership.plan_name ?? 'Plan'} · vence {formatDate(membership.ends_on)}
                            {' '}
                            <span
                                className={cn(
                                    'font-medium',
                                    membership.days_left <= 5 ? 'text-amber-600 dark:text-amber-400' : 'text-foreground',
                                )}
                            >
                                ({membership.days_left} {membership.days_left === 1 ? 'día' : 'días'})
                            </span>
                        </span>
                    ) : (
                        <span>Sin plan vigente</span>
                    )}
                    {member.last_check_in && (
                        <span className="inline-flex items-center gap-1">
                            <Clock className="size-3" />
                            Último registro hoy {formatTime(member.last_check_in)}
                        </span>
                    )}
                </div>
            </div>
            <div className="flex items-center gap-1.5">
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={onShowQr}
                    aria-label={`Ver QR de ${member.full_name}`}
                    title="Ver carnet QR"
                >
                    <QrCode className="size-4" />
                </Button>
                <Button
                    type="button"
                    size="sm"
                    className="flex-1 sm:flex-none"
                    variant={nextDirection === 'out' ? 'outline' : 'default'}
                    disabled={submitting}
                    onClick={() => onRegister(nextDirection)}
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
}

function formatTime(value) {
    if (!value) {
        return '';
    }

    return new Date(value).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
}

export default function AccessIndex({
    logs,
    inside_members: insideMembers,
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
    const [activeIndex, setActiveIndex] = useState(0);
    const scanInputRef = useRef(null);

    const lookup = useMemberLookup('/app/access/members', scanInput);
    const matchedMembers = lookup.isStale ? [] : lookup.results;
    const trimmedScan = scanInput.trim();
    const searching = lookup.pending || lookup.loading;

    useEffect(() => {
        setDate(filters.date ?? '');
        setSearch(filters.search ?? '');
    }, [filters.date, filters.search]);

    useEffect(() => {
        setActiveIndex(0);
    }, [lookup.results]);

    const applyFilters = (overrides = {}) => {
        router.get(
            '/app/access',
            {
                date: overrides.date ?? date,
                search: (overrides.search ?? search) || undefined,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    useDebouncedSearch(search, filters.search, (value) => applyFilters({ search: value }));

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

        if (!trimmedScan) {
            return;
        }

        const isQrPayload = /^pulso:/i.test(trimmedScan);
        const method = isQrPayload ? 'qr' : 'manual';

        if (matchedMembers.length > 0 && !isQrPayload) {
            const cleaned = trimmedScan.replace(/^#/, '');
            const padded = /^\d+$/.test(cleaned) ? cleaned.padStart(3, '0') : cleaned;
            const member = matchedMembers[Math.min(activeIndex, matchedMembers.length - 1)];
            const exactMatch = matchedMembers.find(
                (item) =>
                    item.access_code === cleaned ||
                    item.access_code === padded ||
                    item.document_number === cleaned,
            );

            registerCheckIn({ memberId: (exactMatch ?? member).id, direction: directionMode, method });
            return;
        }

        registerCheckIn({ code: trimmedScan, direction: directionMode, method });
    };

    const handleScanKeyDown = (event) => {
        if (matchedMembers.length === 0) {
            return;
        }

        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActiveIndex((current) => (current + 1) % matchedMembers.length);
        }

        if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActiveIndex((current) => (current - 1 + matchedMembers.length) % matchedMembers.length);
        }

        if (event.key === 'Escape') {
            setScanInput('');
        }
    };

    return (
        <TenantLayout>
            <Head title="Control de asistencia" />

            <PageHeader
                icon={KeyRound}
                eyebrow="Operación y asistencia"
                title="Control de asistencia"
                description="Marca entradas y salidas en un segundo con el código del cliente (ej. 001), DNI, nombre o escaneando el QR."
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
                <div className="mt-6 rounded-xl border bg-card p-3 sm:p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2">
                            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <QrCode className="size-4" />
                            </div>
                            <div>
                                <p className="text-sm font-semibold">Marcación rápida por código, DNI, nombre o QR</p>
                                <p className="text-xs text-muted-foreground">
                                    Escribe el código (ej. 001) o DNI y los resultados aparecen solos. Usa las flechas y Enter para marcar.
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex flex-1 rounded-lg border bg-muted/40 p-0.5 text-xs sm:flex-none">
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
                                            'flex-1 rounded-md px-2.5 py-1.5 font-medium transition-colors sm:flex-none sm:py-1',
                                            directionMode === mode.value
                                                ? 'bg-background text-foreground shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        {mode.label}
                                    </button>
                                ))}
                            </div>
                            <Button type="button" variant="outline" size="sm" onClick={() => setCameraOpen(true)}>
                                <Camera className="size-4" />
                                Cámara QR
                            </Button>
                        </div>
                    </div>

                    <form onSubmit={handleScanSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row">
                        <div className="relative flex-1">
                            <IdCard className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                ref={scanInputRef}
                                autoFocus
                                autoComplete="off"
                                inputMode="search"
                                value={scanInput}
                                onKeyDown={handleScanKeyDown}
                                onChange={(event) => {
                                    setScanInput(event.target.value);
                                    setScanError('');
                                }}
                                placeholder="Escribe el código (ej. 001), DNI, nombre o escanea el QR..."
                                className="h-11 pl-9 pr-16 text-base sm:text-sm"
                            />
                            <div className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
                                {searching && <LoaderCircle className="size-4 animate-spin text-muted-foreground" />}
                                {scanInput && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setScanInput('');
                                            setScanError('');
                                            scanInputRef.current?.focus();
                                        }}
                                        aria-label="Limpiar"
                                        className="text-muted-foreground hover:text-foreground"
                                    >
                                        <X className="size-4" />
                                    </button>
                                )}
                            </div>
                        </div>
                        <Button type="submit" disabled={submitting || !trimmedScan} className="h-11">
                            <UserCheck className="size-4" />
                            Marcar
                        </Button>
                    </form>

                    {scanError && <p className="mt-2 text-xs text-destructive">{scanError}</p>}
                    {lookup.error && <p className="mt-2 text-xs text-destructive">{lookup.error}</p>}

                    {trimmedScan.length === 1 && (
                        <p className="mt-2 text-xs text-muted-foreground">Escribe al menos 2 caracteres para buscar.</p>
                    )}

                    {matchedMembers.length > 0 && (
                        <div className="mt-3 divide-y overflow-hidden rounded-lg border bg-background">
                            {matchedMembers.map((member, index) => (
                                <ResultRow
                                    key={member.id}
                                    member={member}
                                    active={index === activeIndex}
                                    directionMode={directionMode}
                                    submitting={submitting}
                                    onHover={() => setActiveIndex(index)}
                                    onShowQr={() => setQrMember(member)}
                                    onRegister={(direction) =>
                                        registerCheckIn({ memberId: member.id, direction, method: 'manual' })
                                    }
                                />
                            ))}
                        </div>
                    )}

                    {!searching && !lookup.isStale && trimmedScan.length >= 2 && matchedMembers.length === 0 && !lookup.error && (
                        <div className="mt-3 flex items-center gap-2 rounded-lg border border-dashed px-3 py-3 text-xs text-muted-foreground">
                            <SearchX className="size-4 shrink-0" />
                            No hay clientes con "{trimmedScan}". Si es un código QR presiona Enter para validarlo.
                        </div>
                    )}

                    {insideMembers.length > 0 && (
                        <div className="mt-3 border-t pt-3">
                            <p className="mb-2 text-xs font-medium text-muted-foreground">
                                En el gimnasio ahora ({insideMembers.length}) · toca para marcar salida rápida:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {insideMembers.slice(0, 24).map((member) => (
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
                                        title={`Entró ${formatTime(member.checked_in_at)}`}
                                        className="inline-flex max-w-full items-center gap-1.5 rounded-full border bg-muted/40 px-2.5 py-1 text-xs font-medium transition-colors hover:border-primary/40 hover:bg-accent"
                                    >
                                        <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
                                        {member.access_code && (
                                            <span className="font-mono text-[11px] font-semibold text-primary">
                                                #{member.access_code}
                                            </span>
                                        )}
                                        <span className="truncate">{member.full_name}</span>
                                        <span className="text-muted-foreground">{formatTime(member.checked_in_at)}</span>
                                        <LogOut className="size-3 shrink-0 text-muted-foreground" />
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
                        label: 'Asistencias del día',
                        value: stats.total,
                        detail: `${stats.unique_members} clientes distintos · ${formatDate(filters.date)}`,
                    },
                    {
                        icon: CheckCircle2,
                        label: 'Permitidos',
                        value: stats.granted,
                        detail: 'Con membresía vigente',
                        tone: 'success',
                    },
                    {
                        icon: ShieldAlert,
                        label: 'Denegados',
                        value: stats.denied,
                        detail: 'Sin membresía o inactivos',
                        tone: 'danger',
                    },
                ]}
            />

            <div className="mt-4 grid gap-3 rounded-xl border bg-card p-3 sm:grid-cols-[11rem_1fr]">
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
                    />
                </div>
                <form
                    className="space-y-1.5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        applyFilters();
                    }}
                >
                    <Label htmlFor="access-search">Filtrar historial por código, DNI o nombre</Label>
                    <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            id="access-search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Escribe un código (001), DNI o nombre, se filtra automáticamente"
                            className="pl-9"
                        />
                    </div>
                </form>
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
                    <Badge variant="outline">{logs.data.length} en esta página</Badge>
                </div>

                {logs.data.length === 0 ? (
                    <div className="p-4">
                        <EmptyState
                            icon={ArrowLeftRight}
                            title="No hay asistencias registradas"
                            description={
                                can_manage_access
                                    ? 'Escribe un DNI o escanea un código QR arriba para marcar su entrada.'
                                    : 'Las asistencias del día aparecerán aquí.'
                            }
                        />
                    </div>
                ) : (
                    <>
                        <div className="divide-y md:hidden">
                            {logs.data.map((log) => (
                                <div key={log.id} className="flex items-start justify-between gap-3 px-4 py-3">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            {log.member.access_code && (
                                                <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                                                    #{log.member.access_code}
                                                </span>
                                            )}
                                            <p className="truncate text-sm font-medium">{log.member.full_name}</p>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {log.member.document_number} · {formatTime(log.checked_in_at)} · {log.method_label}
                                        </p>
                                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                            <Badge variant="outline">{log.direction_label}</Badge>
                                            <AccessResultBadge granted={log.granted} />
                                            {log.class_name && <Badge variant="secondary">{log.class_name}</Badge>}
                                        </div>
                                        {log.reason && <p className="mt-1 text-xs text-muted-foreground">{log.reason}</p>}
                                    </div>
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
                                </div>
                            ))}
                        </div>

                        <div className="hidden overflow-x-auto px-4 py-3 md:block">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                                        <th className="pb-3 pr-4 font-medium">Hora</th>
                                        <th className="pb-3 pr-4 font-medium">Cliente</th>
                                        <th className="pb-3 pr-4 font-medium">Tipo</th>
                                        <th className="pb-3 pr-4 font-medium">Método</th>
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
                                                <div className="flex items-center gap-1.5">
                                                    {log.member.access_code && (
                                                        <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                                                            #{log.member.access_code}
                                                        </span>
                                                    )}
                                                    <p className="font-medium">{log.member.full_name}</p>
                                                </div>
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
                    </>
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
