<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('members', function (Blueprint $table) {
            $table->string('access_code', 20)->nullable()->after('document_number');
            $table->unique(['tenant_id', 'access_code']);
        });

        $tenants = DB::table('members')
            ->select('tenant_id')
            ->distinct()
            ->pluck('tenant_id');

        foreach ($tenants as $tenantId) {
            $members = DB::table('members')
                ->where('tenant_id', $tenantId)
                ->orderBy('created_at')
                ->orderBy('id')
                ->get(['id']);

            $sequence = 1;

            foreach ($members as $member) {
                DB::table('members')
                    ->where('id', $member->id)
                    ->update(['access_code' => str_pad((string) $sequence, 3, '0', STR_PAD_LEFT)]);
                $sequence++;
            }
        }
    }

    public function down(): void
    {
        Schema::table('members', function (Blueprint $table) {
            $table->dropUnique(['tenant_id', 'access_code']);
            $table->dropColumn('access_code');
        });
    }
};
