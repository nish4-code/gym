<?php

namespace App\Http\Middleware;

use App\Support\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class EnsureTenantIsActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $tenant = TenantContext::get();

        if (! $tenant) {
            abort(404);
        }

        if (! $tenant->isActive()) {
            return Inertia::render('tenant/suspended', [
                'tenant' => $tenant->only('id', 'name', 'slug', 'status'),
            ])->toResponse($request)->setStatusCode(403);
        }

        return $next($request);
    }
}
