<?php

namespace App\Http\Requests\Tenant;

use App\Enums\TenantRole;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreTeamMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', User::class);
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:150', 'unique:users,email'],
            'role' => ['required', Rule::in($this->assignableRoles())],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                $tenant = TenantContext::get();
                $limit = $tenant?->plan?->max_users;

                if ($limit === null) {
                    return;
                }

                $used = User::withoutGlobalScope('tenant')
                    ->where('tenant_id', $tenant->id)
                    ->count();

                if ($used >= $limit) {
                    $validator->errors()->add(
                        'plan',
                        "El plan {$tenant->plan->name} permite {$limit} usuarios y ya estan en uso.",
                    );
                }
            },
        ];
    }

    private function assignableRoles(): array
    {
        return array_map(
            fn (TenantRole $role) => $role->value,
            $this->user()->role->assignableRoles(),
        );
    }
}
