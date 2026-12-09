<?php

namespace App\Http\Controllers\Tenant\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\LoginRequest;
use App\Support\AuditLogger;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AuthenticatedSessionController extends Controller
{
    public function create(): Response
    {
        return Inertia::render('tenant/auth/login', [
            'tenant' => TenantContext::get()?->only('id', 'name', 'slug', 'status'),
        ]);
    }

    public function store(LoginRequest $request): RedirectResponse
    {
        $tenant = TenantContext::get();

        if (! $tenant || ! $tenant->isActive()) {
            throw ValidationException::withMessages([
                'email' => 'El sistema del gimnasio no está activo.',
            ]);
        }

        $request->authenticate($tenant);
        $request->session()->regenerate();
        AuditLogger::log('tenant.login', null, [], $tenant);

        return redirect('/app');
    }

    public function destroy(Request $request): RedirectResponse
    {
        AuditLogger::log('tenant.logout');
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/login');
    }
}
