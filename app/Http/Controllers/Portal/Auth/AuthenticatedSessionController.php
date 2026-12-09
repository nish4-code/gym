<?php

namespace App\Http\Controllers\Portal\Auth;

use App\Http\Controllers\Controller;
use App\Models\Member;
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
    public function create(): Response|RedirectResponse
    {
        if (Auth::guard('member')->check()) {
            return redirect('/portal');
        }

        return Inertia::render('portal/auth/login', [
            'tenant' => TenantContext::get()?->only('id', 'name', 'slug', 'status'),
            'demo' => TenantContext::get()?->slug === 'demo',
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $tenant = TenantContext::get();

        if (! $tenant || ! $tenant->isActive()) {
            throw ValidationException::withMessages([
                'email' => 'El sistema del gimnasio no esta activo.',
            ]);
        }

        $data = $request->validate([
            'email' => ['required', 'string', 'email'],
            'document_number' => ['required', 'string', 'max:40'],
        ]);

        $member = Member::query()
            ->where('email', $data['email'])
            ->where('document_number', strtoupper(trim($data['document_number'])))
            ->first();

        if (! $member) {
            throw ValidationException::withMessages([
                'email' => 'No encontramos un socio con ese correo y documento.',
            ]);
        }

        Auth::guard('member')->login($member);
        $request->session()->regenerate();

        AuditLogger::log('portal.login', $member, [], $tenant);

        return redirect('/portal');
    }

    public function destroy(Request $request): RedirectResponse
    {
        AuditLogger::log('portal.logout');

        Auth::guard('member')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/portal/login');
    }
}
