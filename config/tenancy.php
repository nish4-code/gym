<?php

return [
    'central_domain' => env('CENTRAL_DOMAIN', 'localhost'),
    'tenant_base_domain' => env('TENANT_BASE_DOMAIN') ?: env('CENTRAL_DOMAIN', 'localhost'),
    'modules' => [
        'members' => 'Socios',
        'payments' => 'Cobros',
        'classes' => 'Clases',
        'access' => 'Accesos',
        'reports' => 'Reportes',
        'maintenance' => 'Mantenimiento',
        'communication' => 'Comunicacion',
    ],
];
