<?php

namespace App\Support;

use App\Models\Member;
use App\Models\Membership;
use Illuminate\Support\Collection;

class MemberLookup
{
    public static function normalize(string $term): string
    {
        $term = trim($term);
        $term = preg_replace('/^PULSO:/i', '', $term) ?? $term;

        return trim($term);
    }

    public static function search(string $term, int $limit = 8, bool $onlyActive = false): Collection
    {
        $term = self::normalize($term);

        if (mb_strlen($term) < 2) {
            return collect();
        }

        $words = array_values(array_filter(preg_split('/\s+/', $term) ?: []));

        return Member::query()
            ->with(['activeMemberships.plan'])
            ->when($onlyActive, fn ($query) => $query->where('status', 'active'))
            ->where(function ($query) use ($term, $words) {
                $query->where('document_number', 'like', "{$term}%")
                    ->orWhere(function ($query) use ($words) {
                        foreach ($words as $word) {
                            $query->where(function ($query) use ($word) {
                                $query->where('first_name', 'like', "%{$word}%")
                                    ->orWhere('last_name', 'like', "%{$word}%")
                                    ->orWhere('document_number', 'like', "%{$word}%");
                            });
                        }
                    });
            })
            ->orderByRaw(
                'CASE WHEN document_number = ? THEN 0 WHEN document_number LIKE ? THEN 1 ELSE 2 END',
                [$term, "{$term}%"],
            )
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->limit($limit)
            ->get();
    }

    public static function present(Member $member): array
    {
        $membership = $member->activeMemberships->first();

        return [
            'id' => $member->id,
            'full_name' => $member->fullName(),
            'document_number' => $member->document_number,
            'phone' => $member->phone,
            'is_active' => $member->isActive(),
            'status_label' => $member->status->label(),
            'has_active_membership' => $membership instanceof Membership,
            'membership' => $membership instanceof Membership ? [
                'plan_name' => $membership->plan?->name,
                'ends_on' => $membership->ends_on?->toDateString(),
                'days_left' => (int) $membership->daysLeft(),
            ] : null,
            'qr_code' => 'PULSO:'.$member->document_number,
        ];
    }
}
