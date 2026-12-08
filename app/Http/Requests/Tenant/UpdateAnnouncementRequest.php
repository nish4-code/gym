<?php

namespace App\Http\Requests\Tenant;

use App\Enums\AnnouncementAudience;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAnnouncementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('announcement'));
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:120'],
            'body' => ['required', 'string', 'max:3000'],
            'audience' => ['required', Rule::in(AnnouncementAudience::values())],
            'pinned' => ['boolean'],
            'expires_at' => ['nullable', 'date', 'after:today'],
        ];
    }
}
