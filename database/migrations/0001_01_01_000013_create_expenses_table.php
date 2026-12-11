<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('expenses', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id')->index();
            $table->string('category')->index();
            $table->string('concept');
            $table->unsignedInteger('amount_cents');
            $table->string('payment_method')->default('cash');
            $table->date('expense_date')->index();
            $table->uuid('staff_user_id')->nullable()->index();
            $table->uuid('cash_session_id')->nullable()->index();
            $table->uuid('registered_by')->nullable()->index();
            $table->string('reference')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('tenant_id')->references('id')->on('tenants')->cascadeOnDelete();
            $table->foreign('staff_user_id')->references('id')->on('users')->nullOnDelete();
            $table->foreign('cash_session_id')->references('id')->on('cash_sessions')->nullOnDelete();
            $table->foreign('registered_by')->references('id')->on('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('expenses');
    }
};
