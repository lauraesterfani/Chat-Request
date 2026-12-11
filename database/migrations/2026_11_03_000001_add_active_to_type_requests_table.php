<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('type_requests', 'active')) {
            Schema::table('type_requests', function (Blueprint $table): void {
                $table->boolean('active')->default(true);
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('type_requests', 'active')) {
            Schema::table('type_requests', function (Blueprint $table): void {
                $table->dropColumn('active');
            });
        }
    }
};
