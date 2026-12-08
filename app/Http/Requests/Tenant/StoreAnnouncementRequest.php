<?php

namespace App\Http\Requests\Tenant;

use App\Enums\AnnouncementAudience;
use App\Models\Announcement;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreAnnouncementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', Announcement::class);
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:120'],
            'body' => ['required', 'string', 'max:3000'],
            'audience' => ['required', Rule::in(AnnouncementAudience::values())],
            'pinned' => ['boolean'],
            'publish' => ['boolean'],
            'expires_at' => ['nullable', 'date', 'after:today'],
        ];
    }
}
