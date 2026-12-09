<?php

namespace App\Http\Controllers\Portal;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\AnnouncementRead;
use App\Models\Member;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AnnouncementController extends Controller
{
    public function index(Request $request): Response
    {
        $member = $request->user('member');

        $readIds = AnnouncementRead::query()
            ->where('member_id', $member->id)
            ->pluck('announcement_id')
            ->all();

        $announcements = Announcement::query()
            ->forMembers()
            ->active()
            ->orderByDesc('pinned')
            ->latest('published_at')
            ->get()
            ->map(fn (Announcement $announcement) => [
                'id' => $announcement->id,
                'title' => $announcement->title,
                'body' => $announcement->body,
                'pinned' => $announcement->pinned,
                'is_read' => in_array($announcement->id, $readIds, true),
                'published_at' => $announcement->published_at?->toIso8601String(),
                'expires_at' => $announcement->expires_at?->toIso8601String(),
            ]);

        return Inertia::render('portal/announcements', [
            'announcements' => $announcements,
            'stats' => [
                'total' => $announcements->count(),
                'unread' => $announcements->where('is_read', false)->count(),
                'pinned' => $announcements->where('pinned', true)->count(),
            ],
            'module_active' => TenantContext::get()?->hasModule('communication') ?? false,
        ]);
    }

    public function read(Request $request, Announcement $announcement): RedirectResponse
    {
        $member = $request->user('member');

        $this->ensureVisible($announcement);

        $this->markRead($member, $announcement);

        return back();
    }

    public function readAll(Request $request): RedirectResponse
    {
        $member = $request->user('member');

        Announcement::query()
            ->forMembers()
            ->active()
            ->pluck('id')
            ->each(fn (string $announcementId) => AnnouncementRead::query()->firstOrCreate(
                [
                    'announcement_id' => $announcementId,
                    'member_id' => $member->id,
                ],
                [
                    'read_at' => now(),
                ],
            ));

        return back();
    }

    private function markRead(Member $member, Announcement $announcement): void
    {
        AnnouncementRead::query()->firstOrCreate(
            [
                'announcement_id' => $announcement->id,
                'member_id' => $member->id,
            ],
            [
                'read_at' => now(),
            ],
        );
    }

    private function ensureVisible(Announcement $announcement): void
    {
        if (! $announcement->isVisibleToMembers() || ! $announcement->isPublished() || $announcement->isExpired()) {
            abort(404);
        }
    }
}
