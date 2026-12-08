<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\AnnouncementAudience;
use App\Enums\AnnouncementStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\StoreAnnouncementRequest;
use App\Http\Requests\Tenant\UpdateAnnouncementRequest;
use App\Models\Announcement;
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

        $announcements = Announcement::query()
            ->with('author')
            ->orderByDesc('pinned')
            ->latest()
            ->get()
            ->map(fn (Announcement $announcement) => [
                'id' => $announcement->id,
                'title' => $announcement->title,
                'body' => $announcement->body,
                'audience' => $announcement->audience->value,
                'audience_label' => $announcement->audience->label(),
                'status' => $announcement->status->value,
                'status_label' => $announcement->status->label(),
                'pinned' => $announcement->pinned,
                'author' => $announcement->author?->name,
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
            ],
            'audiences' => array_map(fn (AnnouncementAudience $audience) => [
                'value' => $audience->value,
                'label' => $audience->label(),
            ], AnnouncementAudience::cases()),
            'can_manage' => $request->user()->role->canManageAnnouncements(),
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

        return back()->with('success', $publish ? 'Aviso publicado.' : 'Aviso guardado como borrador.');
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

        AuditLogger::log('announcement.published', $announcement, [
            'title' => $announcement->title,
        ], TenantContext::get());

        return back()->with('success', 'Aviso publicado.');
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
}
