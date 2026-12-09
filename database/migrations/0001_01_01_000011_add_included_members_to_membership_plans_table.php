<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('membership_plans', function (Blueprint $table) {
            $table->unsignedTinyInteger('included_members')->default(1)->after('duration_days');
        });

        Schema::table('memberships', function (Blueprint $table) {
            $table->uuid('parent_membership_id')->nullable()->index()->after('membership_plan_id');
            $table->foreign('parent_membership_id')->references('id')->on('memberships')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('memberships', function (Blueprint $table) {
            $table->dropForeign(['parent_membership_id']);
            $table->dropColumn('parent_membership_id');
        });

        Schema::table('membership_plans', function (Blueprint $table) {
            $table->dropColumn('included_members');
        });
    }
};
