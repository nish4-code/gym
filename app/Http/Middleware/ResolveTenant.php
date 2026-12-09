<?php

namespace App\Http\Middleware;

use App\Models\Tenant;
use App\Support\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ResolveTenant
{
    public function handle(Request $request, Closure $next): Response
    {
        TenantContext::set($this->resolve($request));

        return $next($request);
    }

    protected function resolve(Request $request): ?Tenant
    {
        $host = $request->getHost();
        $centralDomain = config('tenancy.central_domain');
        $tenantBaseDomain = config('tenancy.tenant_base_domain') ?: $centralDomain;

        if ($host === $centralDomain || $host === '127.0.0.1') {
            return null;
        }

        $byDomain = Tenant::where('domain', $host)->first();

        if ($byDomain) {
            return $byDomain;
        }

        $suffix = '.'.$tenantBaseDomain;

        if (! str_ends_with($host, $suffix)) {
            return null;
        }

        $slug = substr($host, 0, -strlen($suffix));

        if ($slug === '' || str_contains($slug, '.')) {
            return null;
        }

        return Tenant::where('slug', $slug)->first();
    }
}
