<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('website_configs', function (Blueprint $table) {
            if (! Schema::hasColumn('website_configs', 'seo_title')) {
                $table->string('seo_title', 191)->nullable();
            }
            if (! Schema::hasColumn('website_configs', 'seo_description')) {
                $table->text('seo_description')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('website_configs', function (Blueprint $table) {
            $table->dropColumn(['seo_title', 'seo_description']);
        });
    }
};
