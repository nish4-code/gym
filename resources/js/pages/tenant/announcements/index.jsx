import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import {
    Archive,
    CheckCircle2,
    FileText,
    Megaphone,
    Pencil,
    Pin,
    Plus,
    Send,
    Trash2,
    Users,
} from 'lucide-react';
import { TenantLayout } from '@/layouts/tenant-layout';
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
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime } from '@/lib/format';

function statusVariant(status) {
    return {
        published: 'success',
        draft: 'warning',
        archived: 'outline',
    }[status] ?? 'outline';
}

function ErrorText({ children }) {
    if (!children) {
        return null;
    }

    return <p className="text-xs text-destructive">{children}</p>;
}

function AnnouncementForm({ form, audiences, onSubmit, onCancel, submitLabel, publishField = false }) {
    return (
        <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                    <Label htmlFor="announcement-title">Título</Label>
                    <Input
                        id="announcement-title"
                        value={form.data.title}
                        onChange={(event) => form.setData('title', event.target.value)}
                        placeholder="Cierre por mantenimiento"
                    />
                    <ErrorText>{form.errors.title}</ErrorText>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="announcement-audience">Audiencia</Label>
                    <Select
                        id="announcement-audience"
                        value={form.data.audience}
                        onChange={(event) => form.setData('audience', event.target.value)}
                    >
                        {audiences.map((audience) => (
                            <option key={audience.value} value={audience.value}>
                                {audience.label}
                            </option>
                        ))}
                    </Select>
                    <ErrorText>{form.errors.audience}</ErrorText>
                </div>
            </div>
            <div className="space-y-2">
                <Label htmlFor="announcement-body">Mensaje</Label>
                <Textarea
                    id="announcement-body"
                    value={form.data.body}
                    onChange={(event) => form.setData('body', event.target.value)}
                    placeholder="Detalla el aviso para el equipo"
                    className="min-h-28"
                />
                <ErrorText>{form.errors.body}</ErrorText>
            </div>
            <div className="space-y-2">
                <Label htmlFor="announcement-expires">Caduca el</Label>
                <Input
                    id="announcement-expires"
                    type="date"
                    value={form.data.expires_at}
                    onChange={(event) => form.setData('expires_at', event.target.value)}
                />
                <ErrorText>{form.errors.expires_at}</ErrorText>
            </div>
            <div className="flex flex-wrap items-center gap-6">
                <label className="flex items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={form.data.pinned}
                        onChange={(event) => form.setData('pinned', event.target.checked)}
                    />
                    Fijar como destacado
                </label>
                {publishField && (
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            className="size-4 accent-primary"
                            checked={form.data.publish}
                            onChange={(event) => form.setData('publish', event.target.checked)}
                        />
                        Publicar ahora
                    </label>
                )}
            </div>
            <DialogFooter>
                <Button type="button" variant="ghost" onClick={onCancel}>
                    Cancelar
                </Button>
                <Button type="submit" disabled={form.processing}>
                    {submitLabel}
                </Button>
            </DialogFooter>
        </form>
    );
}

export default function AnnouncementsIndex({ announcements, stats, audiences, can_manage }) {
    const [createOpen, setCreateOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [deleteId, setDeleteId] = useState(null);

    const form = useForm({
        title: '',
        body: '',
        audience: 'all',
        pinned: false,
        publish: true,
        expires_at: '',
    });

    const editForm = useForm({
        title: '',
        body: '',
        audience: 'all',
        pinned: false,
        expires_at: '',
    });

    const openCreate = () => {
        form.reset();
        form.clearErrors();
        setCreateOpen(true);
    };

    const submit = (event) => {
        event.preventDefault();
        form.post('/app/announcements', {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                setCreateOpen(false);
            },
        });
    };

    const openEdit = (announcement) => {
        setEditing(announcement);
        editForm.setData({
            title: announcement.title,
            body: announcement.body,
            audience: announcement.audience,
            pinned: announcement.pinned,
            expires_at: announcement.expires_at ? announcement.expires_at.slice(0, 10) : '',
        });
        editForm.clearErrors();
    };

    const submitEdit = (event) => {
        event.preventDefault();
        editForm.patch(`/app/announcements/${editing.id}`, {
            preserveScroll: true,
            onSuccess: () => setEditing(null),
        });
    };

    const publish = (id) => {
        router.post(`/app/announcements/${id}/publish`, {}, { preserveScroll: true });
    };

    const archive = (id) => {
        router.post(`/app/announcements/${id}/archive`, {}, { preserveScroll: true });
    };

    const remove = (id) => {
        router.delete(`/app/announcements/${id}`, {
            preserveScroll: true,
            onFinish: () => setDeleteId(null),
        });
    };

    return (
        <TenantLayout>
            <Head title="Avisos" />

            <PageHeader
                icon={Megaphone}
                eyebrow="Comunicación interna"
                title="Avisos del gimnasio"
                description="Publica comunicados para el personal y los socios, fija los importantes y archiva los obsoletos."
                actions={
                    can_manage && (
                        <Button onClick={openCreate}>
                            <Plus className="size-4" />
                            Nuevo aviso
                        </Button>
                    )
                }
            />

            <MetricStrip
                className="mt-6"
                items={[
                    {
                        icon: Megaphone,
                        label: 'Publicados',
                        value: stats.published,
                        detail: 'Visibles para su audiencia',
                        tone: 'success',
                    },
                    {
                        icon: Pin,
                        label: 'Destacados',
                        value: stats.pinned,
                        detail: 'Fijados al inicio del tablon',
                        tone: 'warning',
                    },
                    {
                        icon: FileText,
                        label: 'Borradores',
                        value: stats.drafts,
                        detail: 'Pendientes de publicar',
                    },
                    {
                        icon: Archive,
                        label: 'Archivados',
                        value: stats.archived,
                        detail: 'Fuera del tablon activo',
                    },
                ]}
            />

            <div className="mt-4 grid gap-4 xl:grid-cols-3">
                <div className="overflow-hidden rounded-xl border bg-card xl:col-span-2">
                    <div className="border-b px-4 py-3">
                        <p className="text-sm font-semibold">Tablon</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {announcements.length} avisos en total, ordenados por destacados y fecha.
                        </p>
                    </div>

                    {announcements.length === 0 ? (
                        <div className="p-4">
                            <EmptyState
                                icon={Megaphone}
                                title="Todavía no hay avisos"
                                description={
                                    can_manage
                                        ? 'Publica el primer comunicado para el equipo.'
                                        : 'Cuando el equipo publique avisos apareceran aquí.'
                                }
                                action={
                                    can_manage && (
                                        <Button size="sm" onClick={openCreate}>
                                            <Plus className="size-4" />
                                            Nuevo aviso
                                        </Button>
                                    )
                                }
                            />
                        </div>
                    ) : (
                        <div className="divide-y">
                            {announcements.map((announcement) => (
                                <article
                                    key={announcement.id}
                                    className="px-4 py-4 transition-colors hover:bg-muted/20"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                {announcement.pinned && <Pin className="size-3.5 text-primary" />}
                                                <p className="font-medium">{announcement.title}</p>
                                                <Badge variant={statusVariant(announcement.status)}>
                                                    {announcement.status_label}
                                                </Badge>
                                                <Badge variant="outline">{announcement.audience_label}</Badge>
                                            </div>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                {announcement.author ?? 'Sistema'} ·{' '}
                                                {announcement.published_at
                                                    ? `publicado ${formatDateTime(announcement.published_at)}`
                                                    : `creado ${formatDateTime(announcement.created_at)}`}
                                                {announcement.expires_at
                                                    ? ` · caduca ${formatDateTime(announcement.expires_at)}`
                                                    : ''}
                                            </p>
                                        </div>
                                        {can_manage && (
                                            <div className="flex flex-wrap items-center gap-2">
                                                {announcement.status !== 'published' && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => publish(announcement.id)}
                                                    >
                                                        <CheckCircle2 className="size-3.5" />
                                                        Publicar
                                                    </Button>
                                                )}
                                                {announcement.status !== 'archived' && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => archive(announcement.id)}
                                                    >
                                                        <Archive className="size-3.5" />
                                                        Archivar
                                                    </Button>
                                                )}
                                                <Button variant="ghost" size="sm" onClick={() => openEdit(announcement)}>
                                                    <Pencil className="size-3.5" />
                                                    Editar
                                                </Button>
                                                {deleteId === announcement.id ? (
                                                    <>
                                                        <Button
                                                            variant="destructive"
                                                            size="sm"
                                                            onClick={() => remove(announcement.id)}
                                                        >
                                                            Confirmar
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => setDeleteId(null)}
                                                        >
                                                            Cancelar
                                                        </Button>
                                                    </>
                                                ) : (
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        aria-label={`Eliminar ${announcement.title}`}
                                                        onClick={() => setDeleteId(announcement.id)}
                                                    >
                                                        <Trash2 className="size-4" />
                                                    </Button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    <p className="mt-3 whitespace-pre-line text-sm text-muted-foreground">
                                        {announcement.body}
                                    </p>
                                </article>
                            ))}
                        </div>
                    )}
                </div>

                <div className="space-y-4">
                    <div className="rounded-xl border bg-card p-4">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <Users className="size-4 text-primary" />
                            Audiencias
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">A quien llega cada aviso.</p>
                        <div className="mt-3 space-y-2">
                            {audiences.map((audience) => {
                                const count = announcements.filter(
                                    (announcement) =>
                                        announcement.audience === audience.value &&
                                        announcement.status === 'published',
                                ).length;

                                return (
                                    <div
                                        key={audience.value}
                                        className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                                    >
                                        <span>{audience.label}</span>
                                        <Badge variant="outline">{count} publicados</Badge>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="rounded-xl border bg-card p-4">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <Megaphone className="size-4 text-primary" />
                            Buenas practicas
                        </p>
                        <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
                            <li>Fija solo los avisos que deban permanecer visibles.</li>
                            <li>Archiva los comunicados obsoletos para mantener el tablon limpio.</li>
                            <li>Define una caducidad cuando el aviso tenga una fecha limite.</li>
                            <li>Las publicaciones y archivos quedan registrados en auditoría.</li>
                        </ul>
                    </div>
                </div>
            </div>

            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Nuevo aviso</DialogTitle>
                        <DialogDescription>Redacta el comunicado, elige su audiencia y decidete a publicarlo.</DialogDescription>
                    </DialogHeader>
                    <AnnouncementForm
                        form={form}
                        audiences={audiences}
                        onSubmit={submit}
                        onCancel={() => setCreateOpen(false)}
                        submitLabel={form.data.publish ? 'Publicar aviso' : 'Guardar borrador'}
                        publishField
                    />
                </DialogContent>
            </Dialog>

            <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Editar aviso</DialogTitle>
                        <DialogDescription>{editing?.title}</DialogDescription>
                    </DialogHeader>
                    {editing && (
                        <AnnouncementForm
                            form={editForm}
                            audiences={audiences}
                            onSubmit={submitEdit}
                            onCancel={() => setEditing(null)}
                            submitLabel={
                                <>
                                    <Send className="size-4" />
                                    Guardar cambios
                                </>
                            }
                        />
                    )}
                </DialogContent>
            </Dialog>
        </TenantLayout>
    );
}
