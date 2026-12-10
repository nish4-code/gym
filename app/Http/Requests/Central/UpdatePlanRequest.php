<?php

namespace App\Http\Requests\Central;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class UpdatePlanRequest extends FormRequest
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
        $plan = $this->route('plan');

        return [
            'name' => ['required', 'string', 'max:100'],
            'slug' => ['required', 'string', 'max:60', 'alpha_dash', Rule::unique('plans', 'slug')->ignore($plan?->id)],
            'price_cents' => ['required', 'integer', 'min:0', 'max:100000000'],
            'max_users' => ['required', 'integer', 'min:1', 'max:10000'],
            'max_members' => ['required', 'integer', 'min:1', 'max:1000000'],
            'modules' => ['required', 'array', 'min:1'],
            'modules.*' => ['string', Rule::in(array_keys(config('tenancy.modules')))],
        ];
    }
}
