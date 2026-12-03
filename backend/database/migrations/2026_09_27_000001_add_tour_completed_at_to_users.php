<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('kostos_users', 'tour_completed_at')) {
            Schema::table('kostos_users', function (Blueprint $table) {
                $table->timestamp('tour_completed_at')->nullable();
            });
        }
    }

    public function down(): void
    {
        Schema::table('kostos_users', function (Blueprint $table) {
            $table->dropColumn('tour_completed_at');
        });
    }
};
