<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('inventory_items', function (Blueprint $table) {
            $table->unsignedInteger('sale_price_cents')->default(0)->after('unit_cost_cents');
            $table->boolean('is_sellable')->default(true)->after('is_active');
        });

        Schema::create('pos_sales', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id')->index();
            $table->uuid('member_id')->nullable()->index();
            $table->uuid('cash_session_id')->nullable()->index();
            $table->uuid('user_id')->nullable()->index();
            $table->string('number');
            $table->unsignedInteger('total_cents');
            $table->string('payment_method')->default('cash');
            $table->json('payment_breakdown')->nullable();
            $table->string('reference')->nullable();
            $table->text('notes')->nullable();
            $table->timestamp('sold_at');
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['tenant_id', 'number']);
            $table->foreign('tenant_id')->references('id')->on('tenants')->cascadeOnDelete();
            $table->foreign('member_id')->references('id')->on('members')->nullOnDelete();
            $table->foreign('cash_session_id')->references('id')->on('cash_sessions')->nullOnDelete();
            $table->foreign('user_id')->references('id')->on('users')->nullOnDelete();
        });

        Schema::create('pos_sale_items', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id')->index();
            $table->uuid('pos_sale_id')->index();
            $table->uuid('inventory_item_id')->nullable()->index();
            $table->string('product_name');
            $table->unsignedInteger('quantity');
            $table->unsignedInteger('unit_price_cents');
            $table->unsignedInteger('subtotal_cents');
            $table->timestamps();

            $table->foreign('tenant_id')->references('id')->on('tenants')->cascadeOnDelete();
            $table->foreign('pos_sale_id')->references('id')->on('pos_sales')->cascadeOnDelete();
            $table->foreign('inventory_item_id')->references('id')->on('inventory_items')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pos_sale_items');
        Schema::dropIfExists('pos_sales');

        Schema::table('inventory_items', function (Blueprint $table) {
            $table->dropColumn(['sale_price_cents', 'is_sellable']);
        });
    }
};
