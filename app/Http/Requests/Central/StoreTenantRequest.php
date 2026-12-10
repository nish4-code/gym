<?php

namespace App\Http\Requests\Central;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class StoreTenantRequest extends FormRequest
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
        return [
            'name' => ['required', 'string', 'max:120'],
            'slug' => ['required', 'string', 'max:60', 'alpha_dash', 'unique:tenants,slug'],
            'domain' => ['nullable', 'string', 'max:120', 'unique:tenants,domain'],
            'plan_id' => ['required', 'uuid', 'exists:plans,id'],
            'status' => ['nullable', Rule::in(['pending', 'active'])],
            'admin_name' => ['required', 'string', 'max:120'],
            'admin_email' => ['required', 'string', 'email', 'max:150', 'unique:users,email'],
            'admin_password' => ['required', 'string', 'min:8', 'confirmed'],
            'modules' => ['array'],
            'modules.*' => ['string', Rule::in(array_keys(config('tenancy.modules')))],
        ];
    }
}
