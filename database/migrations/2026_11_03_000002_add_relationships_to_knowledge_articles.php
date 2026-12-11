<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('knowledge_articles', function (Blueprint $table): void {
            $table->json('related_service_ids')->nullable();
            $table->json('related_form_fields')->nullable();
            $table->json('related_template_ids')->nullable();
        });

        Schema::table('knowledge_article_versions', function (Blueprint $table): void {
            $table->json('related_service_ids')->nullable();
            $table->json('related_form_fields')->nullable();
            $table->json('related_template_ids')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('knowledge_article_versions', function (Blueprint $table): void {
            $table->dropColumn(['related_service_ids', 'related_form_fields', 'related_template_ids']);
        });

        Schema::table('knowledge_articles', function (Blueprint $table): void {
            $table->dropColumn(['related_service_ids', 'related_form_fields', 'related_template_ids']);
        });
    }
};
