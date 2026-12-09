<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\AnnouncementAudience;
use App\Enums\AnnouncementStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\StoreAnnouncementRequest;
use App\Http\Requests\Tenant\UpdateAnnouncementRequest;
use App\Models\Announcement;
use App\Models\AnnouncementRead;
use App\Support\AnnouncementNotifier;
use App\Support\AuditLogger;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AnnouncementController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Announcement::class);

        $user = $request->user();
        $canManage = $user->role->canManageAnnouncements();

        $announcements = Announcement::query()
            ->with('author')
            ->when(! $canManage, fn ($query) => $query->forStaff())
            ->orderByDesc('pinned')
            ->latest()
            ->get();

        $readIds = AnnouncementRead::query()
            ->where('user_id', $user->id)
            ->pluck('announcement_id')
            ->all();

        $announcements = $announcements->map(fn (Announcement $announcement) => [
            'id' => $announcement->id,
            'title' => $announcement->title,
            'body' => $announcement->body,
            'audience' => $announcement->audience->value,
            'audience_label' => $announcement->audience->label(),
            'status' => $announcement->status->value,
            'status_label' => $announcement->status->label(),
            'pinned' => $announcement->pinned,
            'author' => $announcement->author?->name,
            'is_read' => in_array($announcement->id, $readIds, true),
            'recipients_count' => $announcement->recipients_count,
            'last_notified_at' => $announcement->last_notified_at?->toIso8601String(),
            'published_at' => $announcement->published_at?->toIso8601String(),
            'expires_at' => $announcement->expires_at?->toIso8601String(),
            'created_at' => $announcement->created_at->toIso8601String(),
        ]);

        return Inertia::render('tenant/announcements/index', [
            'announcements' => $announcements,
            'stats' => [
                'published' => $announcements->where('status', AnnouncementStatus::Published->value)->count(),
                'drafts' => $announcements->where('status', AnnouncementStatus::Draft->value)->count(),
                'archived' => $announcements->where('status', AnnouncementStatus::Archived->value)->count(),
                'pinned' => $announcements->where('pinned', true)->count(),
                'unread' => $announcements
                    ->where('status', AnnouncementStatus::Published->value)
                    ->where('is_read', false)
                    ->count(),
            ],
            'audiences' => array_map(fn (AnnouncementAudience $audience) => [
                'value' => $audience->value,
                'label' => $audience->label(),
            ], AnnouncementAudience::cases()),
            'can_manage' => $canManage,
        ]);
    }

    public function store(StoreAnnouncementRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $publish = (bool) ($data['publish'] ?? false);

        $announcement = Announcement::create([
            'author_id' => $request->user()->id,
            'title' => $data['title'],
            'body' => $data['body'],
            'audience' => $data['audience'],
            'status' => $publish ? AnnouncementStatus::Published->value : AnnouncementStatus::Draft->value,
            'pinned' => $data['pinned'] ?? false,
            'published_at' => $publish ? now() : null,
            'expires_at' => $data['expires_at'] ?? null,
        ]);

        AuditLogger::log('announcement.created', $announcement, [
            'title' => $announcement->title,
            'status' => $announcement->status->value,
            'audience' => $announcement->audience->value,
        ], TenantContext::get());

        if ($publish) {
            $sent = AnnouncementNotifier::deliver($announcement);

            return back()->with('success', "Aviso publicado y enviado a {$sent} destinatarios.");
        }

        return back()->with('success', 'Aviso guardado como borrador.');
    }

    public function update(UpdateAnnouncementRequest $request, Announcement $announcement): RedirectResponse
    {
        $data = $request->validated();

        $announcement->update([
            'title' => $data['title'],
            'body' => $data['body'],
            'audience' => $data['audience'],
            'pinned' => $data['pinned'] ?? false,
            'expires_at' => $data['expires_at'] ?? null,
        ]);

        AuditLogger::log('announcement.updated', $announcement, [
            'title' => $announcement->title,
        ], TenantContext::get());

        return back()->with('success', 'Aviso actualizado.');
    }

    public function publish(Announcement $announcement): RedirectResponse
    {
        $this->authorize('update', $announcement);

        $announcement->update([
            'status' => AnnouncementStatus::Published->value,
            'published_at' => $announcement->published_at ?? now(),
        ]);

        $sent = AnnouncementNotifier::deliver($announcement);

        AuditLogger::log('announcement.published', $announcement, [
            'title' => $announcement->title,
            'recipients' => $sent,
        ], TenantContext::get());

        return back()->with('success', "Aviso publicado y enviado a {$sent} destinatarios.");
    }

    public function resend(Announcement $announcement): RedirectResponse
    {
        $this->authorize('update', $announcement);

        if (! $announcement->isPublished()) {
            return back()->with('error', 'Publica el aviso antes de reenviarlo.');
        }

        $sent = AnnouncementNotifier::deliver($announcement);

        return back()->with('success', "Aviso reenviado a {$sent} destinatarios.");
    }

    public function archive(Announcement $announcement): RedirectResponse
    {
        $this->authorize('update', $announcement);

        $announcement->update([
            'status' => AnnouncementStatus::Archived->value,
        ]);

        AuditLogger::log('announcement.archived', $announcement, [
            'title' => $announcement->title,
        ], TenantContext::get());

        return back()->with('success', 'Aviso archivado.');
    }

    public function destroy(Announcement $announcement): RedirectResponse
    {
        $this->authorize('delete', $announcement);

        AuditLogger::log('announcement.deleted', $announcement, [
            'title' => $announcement->title,
        ], TenantContext::get());

        $announcement->delete();

        return back()->with('success', 'Aviso eliminado.');
    }

    public function read(Request $request, Announcement $announcement): RedirectResponse
    {
        $this->authorize('view', $announcement);

        $user = $request->user();

        if (! $user->role->canManageAnnouncements() && ! $announcement->isVisibleToStaff()) {
            abort(403);
        }

        AnnouncementRead::query()->firstOrCreate(
            [
                'announcement_id' => $announcement->id,
                'user_id' => $user->id,
            ],
            [
                'read_at' => now(),
            ],
        );

        return back();
    }

    public function readAll(Request $request): RedirectResponse
    {
        $this->authorize('viewAny', Announcement::class);

        $user = $request->user();

        Announcement::query()
            ->active()
            ->when(! $user->role->canManageAnnouncements(), fn ($query) => $query->forStaff())
            ->pluck('id')
            ->each(fn (string $announcementId) => AnnouncementRead::query()->firstOrCreate(
                [
                    'announcement_id' => $announcementId,
                    'user_id' => $user->id,
                ],
                [
                    'read_at' => now(),
                ],
            ));

        return back();
    }
}
