<?php

namespace App\Http\Middleware;

use App\Support\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureTenantModule
{
    public function handle(Request $request, Closure $next, string $module): Response
    {
        $tenant = TenantContext::get();

        if (! $tenant || ! $tenant->hasModule($module)) {
            abort(404);
        }

        return $next($request);
    }
}
