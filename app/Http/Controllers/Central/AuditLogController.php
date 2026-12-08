<?php

namespace App\Http\Controllers\Central;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Inertia\Inertia;
use Inertia\Response;

class AuditLogController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('central/audit/index', [
            'logs' => AuditLog::with(['tenant', 'actor'])
                ->latest('created_at')
                ->limit(100)
                ->get(),
        ]);
    }
}
