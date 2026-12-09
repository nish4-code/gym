<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureCentralContext
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->is('central') || $request->is('central/*')) {
            $host = $request->getHost();
            $centralDomain = config('tenancy.central_domain');

            if ($host !== $centralDomain && $host !== '127.0.0.1') {
                abort(404);
            }
        }

        return $next($request);
    }
}
