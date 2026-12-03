<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('website_configs', function (Blueprint $table) {
            if (! Schema::hasColumn('website_configs', 'hero_image')) {
                $table->text('hero_image')->nullable();
            }
            if (! Schema::hasColumn('website_configs', 'gallery')) {
                $table->json('gallery')->nullable();
            }
            if (! Schema::hasColumn('website_configs', 'custom_sections')) {
                $table->json('custom_sections')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('website_configs', function (Blueprint $table) {
            $table->dropColumn(['hero_image', 'gallery', 'custom_sections']);
        });
    }
};
