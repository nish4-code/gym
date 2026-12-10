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
        $term = ltrim($term, '#');

        return trim($term);
    }

    public static function search(string $term, int $limit = 8, bool $onlyActive = false): Collection
    {
        $term = self::normalize($term);

        if (mb_strlen($term) < 2) {
            return collect();
        }

        $paddedCode = ctype_digit($term) ? str_pad($term, 3, '0', STR_PAD_LEFT) : $term;
        $words = array_values(array_filter(preg_split('/\s+/', $term) ?: []));

        return Member::query()
            ->with(['activeMemberships.plan'])
            ->when($onlyActive, fn ($query) => $query->where('status', 'active'))
            ->where(function ($query) use ($term, $paddedCode, $words) {
                $query->where('access_code', $term)
                    ->orWhere('access_code', $paddedCode)
                    ->orWhere('access_code', 'like', "{$term}%")
                    ->orWhere('document_number', 'like', "{$term}%")
                    ->orWhere(function ($query) use ($words) {
                        foreach ($words as $word) {
                            $query->where(function ($query) use ($word) {
                                $query->where('first_name', 'like', "%{$word}%")
                                    ->orWhere('last_name', 'like', "%{$word}%")
                                    ->orWhere('document_number', 'like', "%{$word}%")
                                    ->orWhere('access_code', 'like', "%{$word}%");
                            });
                        }
                    });
            })
            ->orderByRaw(
                'CASE WHEN access_code = ? OR access_code = ? THEN 0 WHEN document_number = ? THEN 1 WHEN access_code LIKE ? THEN 2 WHEN document_number LIKE ? THEN 3 ELSE 4 END',
                [$term, $paddedCode, $term, "{$term}%", "{$term}%"],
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
            'access_code' => $member->access_code,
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
