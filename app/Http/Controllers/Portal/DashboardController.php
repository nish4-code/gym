<?php

namespace App\Http\Controllers\Portal;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\AnnouncementRead;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Membership;
use App\Support\TenantContext;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $member = $request->user('member');
        $tenant = TenantContext::get();
        $member->load(['memberships' => fn ($query) => $query->with('plan')->orderByDesc('starts_on')]);

        $current = $member->currentMembership();
        $invoices = $member->invoices()
            ->withSum('payments', 'amount_cents')
            ->latest('issue_date')
            ->limit(6)
            ->get();

        $announcements = Announcement::query()
            ->forMembers()
            ->active()
            ->orderByDesc('pinned')
            ->latest('published_at')
            ->limit(3)
            ->get();

        $readIds = AnnouncementRead::query()
            ->where('member_id', $member->id)
            ->pluck('announcement_id')
            ->all();

        $pending = $member->invoices()
            ->whereIn('status', ['pending', 'overdue'])
            ->get()
            ->sum(fn (Invoice $invoice) => $invoice->balanceCents());

        $unread = Announcement::query()
            ->forMembers()
            ->active()
            ->whereNotIn('id', $readIds)
            ->count();

        return Inertia::render('portal/dashboard', [
            'member' => $this->memberData($member),
            'membership' => $current ? $this->membershipData($current) : null,
            'invoices' => $invoices->map(fn (Invoice $invoice) => $this->invoiceData($invoice)),
            'announcements' => $announcements->map(fn (Announcement $announcement) => $this->announcementData(
                $announcement,
                in_array($announcement->id, $readIds, true),
            )),
            'stats' => [
                'pending_count' => $member->invoices()->whereIn('status', ['pending', 'overdue'])->count(),
                'pending_cents' => $pending,
                'unread_announcements' => $unread,
                'days_left' => $current?->daysLeft() ?? 0,
            ],
            'modules' => [
                'communication' => $tenant?->hasModule('communication') ?? false,
                'payments' => $tenant?->hasModule('payments') ?? false,
            ],
        ]);
    }

    private function memberData(Member $member): array
    {
        return [
            'id' => $member->id,
            'first_name' => $member->first_name,
            'last_name' => $member->last_name,
            'full_name' => $member->fullName(),
            'email' => $member->email,
            'phone' => $member->phone,
            'status' => $member->status->value,
            'status_label' => $member->status->label(),
            'joined_at' => $member->joined_at?->toDateString(),
        ];
    }

    private function membershipData(Membership $membership): array
    {
        $status = $membership->effectiveStatus();

        return [
            'id' => $membership->id,
            'plan_name' => $membership->plan?->name,
            'starts_on' => $membership->starts_on->toDateString(),
            'ends_on' => $membership->ends_on->toDateString(),
            'status' => $status->value,
            'status_label' => $status->label(),
            'price_cents' => $membership->price_cents,
            'days_left' => $membership->daysLeft(),
        ];
    }

    private function invoiceData(Invoice $invoice): array
    {
        $status = $invoice->effectiveStatus();
        $paid = (int) ($invoice->payments_sum_amount_cents ?? 0);

        return [
            'id' => $invoice->id,
            'number' => $invoice->number,
            'concept' => $invoice->concept,
            'amount_cents' => $invoice->amount_cents,
            'paid_cents' => $paid,
            'balance_cents' => max(0, $invoice->amount_cents - $paid),
            'status' => $status->value,
            'status_label' => $status->label(),
            'issue_date' => $invoice->issue_date->toDateString(),
            'due_date' => $invoice->due_date->toDateString(),
        ];
    }

    private function announcementData(Announcement $announcement, bool $isRead): array
    {
        return [
            'id' => $announcement->id,
            'title' => $announcement->title,
            'body' => $announcement->body,
            'pinned' => $announcement->pinned,
            'is_read' => $isRead,
            'published_at' => $announcement->published_at?->toIso8601String(),
        ];
    }
}
