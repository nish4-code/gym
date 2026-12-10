<?php

use App\Http\Middleware\EnsureCentralContext;
use App\Http\Middleware\EnsureTenantModule;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\ResolveTenant;
use Illuminate\Contracts\Auth\Middleware\AuthenticatesRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->trustProxies(at: '*');

        $middleware->web(
            append: [
                EnsureCentralContext::class,
                HandleInertiaRequests::class,
            ],
            prepend: [
                ResolveTenant::class,
            ],
        );

        $middleware->prependToPriorityList(
            AuthenticatesRequests::class,
            EnsureCentralContext::class,
        );

        $middleware->prependToPriorityList(
            SubstituteBindings::class,
            ResolveTenant::class,
        );

        $middleware->alias([
            'module' => EnsureTenantModule::class,
        ]);

        $middleware->redirectGuestsTo(
            fn (Request $request) => match (true) {
                $request->is('central'), $request->is('central/*') => '/central/login',
                $request->is('portal'), $request->is('portal/*') => '/portal/login',
                default => '/login',
            },
        );
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
