<?php

namespace App\Http\Requests\Central;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class UpdateTenantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->filled('slug')) {
            $this->merge([
                'slug' => Str::slug($this->input('slug')),
            ]);
        }
    }

    public function rules(): array
    {
        $tenant = $this->route('tenant');

        return [
            'name' => ['required', 'string', 'max:120'],
            'slug' => ['required', 'string', 'max:60', 'alpha_dash', Rule::unique('tenants', 'slug')->ignore($tenant?->id)],
            'domain' => ['nullable', 'string', 'max:120', Rule::unique('tenants', 'domain')->ignore($tenant?->id)],
            'plan_id' => ['required', 'uuid', 'exists:plans,id'],
            'status' => ['required', Rule::in(['pending', 'active', 'suspended', 'cancelled'])],
        ];
    }
}
