<?php

namespace App\Http\Middleware;

use App\Support\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureTenantMember
{
    public function handle(Request $request, Closure $next): Response
    {
        $tenant = TenantContext::get();
        $member = $request->user('member');

        if (! $tenant || ! $member || $member->tenant_id !== $tenant->id) {
            Auth::guard('member')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect('/portal/login');
        }

        return $next($request);
    }
}
