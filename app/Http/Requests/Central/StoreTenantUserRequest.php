<?php

namespace App\Http\Requests\Central;

use App\Enums\TenantRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTenantUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:150', 'unique:users,email'],
            'role' => ['required', Rule::in(array_map(fn (TenantRole $role) => $role->value, TenantRole::cases()))],
            'password' => ['required', 'string', 'min:8'],
        ];
    }
}
