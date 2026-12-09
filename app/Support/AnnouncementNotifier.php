<?php

namespace App\Support;

use App\Mail\AnnouncementPublishedMail;
use App\Models\Announcement;
use App\Models\Member;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Mail;
use Throwable;

class AnnouncementNotifier
{
    public static function deliver(Announcement $announcement): int
    {
        $tenant = $announcement->tenant ?? TenantContext::get();

        if (! $tenant instanceof Tenant) {
            return 0;
        }

        $recipients = self::recipients($announcement);
        $sent = 0;

        foreach ($recipients as $recipient) {
            try {
                Mail::to($recipient['email'])->send(
                    new AnnouncementPublishedMail($announcement, $tenant, $recipient['type']),
                );
                $sent++;
            } catch (Throwable $exception) {
                continue;
            }
        }

        $announcement->update([
            'recipients_count' => $sent,
            'last_notified_at' => now(),
        ]);

        AuditLogger::log('announcement.notified', $announcement, [
            'title' => $announcement->title,
            'audience' => $announcement->audience->value,
            'recipients' => $sent,
        ], $tenant);

        return $sent;
    }

    private static function recipients(Announcement $announcement): Collection
    {
        $recipients = collect();

        if ($announcement->reachesStaff()) {
            User::query()
                ->whereNotNull('email')
                ->get()
                ->filter(fn (User $user) => $user->role->isStaff())
                ->each(fn (User $user) => $recipients->push([
                    'email' => $user->email,
                    'type' => 'staff',
                ]));
        }

        if ($announcement->reachesMembers()) {
            Member::query()
                ->whereNotNull('email')
                ->get()
                ->each(fn (Member $member) => $recipients->push([
                    'email' => $member->email,
                    'type' => 'member',
                ]));
        }

        return $recipients
            ->filter(fn (array $recipient) => filter_var($recipient['email'], FILTER_VALIDATE_EMAIL))
            ->unique(fn (array $recipient) => strtolower($recipient['email']))
            ->values();
    }
}
