<?php

namespace App\Support;

use App\Models\AuditLog;
use App\Models\Tenant;
use Illuminate\Database\Eloquent\Model;

class AuditLogger
{
    public static function log(string $action, ?Model $subject = null, array $metadata = [], ?Tenant $tenant = null): AuditLog
    {
        $actor = auth('superadmin')->user() ?? auth('member')->user() ?? auth()->user();

        return AuditLog::create([
            'tenant_id' => $tenant?->id ?? TenantContext::id(),
            'actor_type' => $actor ? $actor::class : null,
            'actor_id' => $actor?->getKey(),
            'action' => $action,
            'subject_type' => $subject ? $subject::class : null,
            'subject_id' => $subject?->getKey(),
            'metadata' => $metadata,
            'ip_address' => request()->ip(),
            'created_at' => now(),
        ]);
    }
}
