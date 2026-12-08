<?php

namespace App\Http\Requests\Tenant;

use App\Enums\TenantRole;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateTeamMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('user'));
    }

    public function rules(): array
    {
        $target = $this->route('user');

        return [
            'name' => ['required', 'string', 'max:120'],
            'email' => [
                'required',
                'string',
                'email',
                'max:150',
                Rule::unique('users', 'email')->ignore($target->id),
            ],
            'role' => ['required', Rule::in($this->assignableRoles())],
            'password' => ['nullable', 'string', 'min:8', 'confirmed'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                $actor = $this->user();
                $target = $this->route('user');
                $role = TenantRole::tryFrom((string) $this->input('role'));

                if (! $role) {
                    return;
                }

                if ($actor->is($target) && $role !== $target->role) {
                    $validator->errors()->add('role', 'No puedes cambiar tu propio rol.');
                }

                if ($target->role === TenantRole::Admin && $role !== TenantRole::Admin) {
                    $admins = User::withoutGlobalScope('tenant')
                        ->where('tenant_id', $target->tenant_id)
                        ->where('role', TenantRole::Admin->value)
                        ->count();

                    if ($admins <= 1) {
                        $validator->errors()->add('role', 'El gimnasio necesita al menos un administrador.');
                    }
                }
            },
        ];
    }

    private function assignableRoles(): array
    {
        $target = $this->route('user');
        $roles = $this->user()->role->assignableRoles();

        if ($target && ! in_array($target->role, $roles, true)) {
            $roles[] = $target->role;
        }

        return array_map(
            fn (TenantRole $role) => $role->value,
            $roles,
        );
    }
}
