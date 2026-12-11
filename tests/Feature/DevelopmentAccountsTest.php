<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\RequestDraft;
use App\Models\ServiceCatalogEntry;
use App\Models\ServiceOpeningWindow;
use App\Models\StaffAdmin;
use App\Models\TypeRequest;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\DevDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DevelopmentAccountsTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeders_create_repeatable_accounts_and_preserve_course_ids(): void
    {
        $this->seed(DatabaseSeeder::class);
        $courseId = Course::where('code', 'TSI-2025')->value('id');
        $this->seed(DatabaseSeeder::class);

        $this->assertSame($courseId, Course::where('code', 'TSI-2025')->value('id'));
        $this->assertSame(2, User::where('email', 'like', 'qa.student.%@example.test')->count());
        $this->assertSame(4, StaffAdmin::where('email', 'like', 'qa.%@example.test')->count());
        $this->postJson('/api/login', ['matricula' => '20241TSIIG001', 'password' => 'ChatRequest-Teste2026!'])
            ->assertOk()->assertJsonPath('must_change_password', false);
        $this->postJson('/api/login/staff', ['email' => 'qa.coordenacao@example.test', 'password' => 'ChatRequest-Teste2026!'])
            ->assertOk()->assertJsonPath('user.role', 'coordenacao');
    }

    public function test_local_demo_seeder_creates_catalog_entries_and_windows_idempotently(): void
    {
        $this->seed(DatabaseSeeder::class);
        $previousAppEnv = config('app.env');
        config(['app.env' => 'local']);

        try {
            $this->seed(DevDataSeeder::class);
            $firstCatalogIds = ServiceCatalogEntry::query()->orderBy('type_request_id')->pluck('id')->all();
            $this->seed(DevDataSeeder::class);

            $this->assertCount(36, $firstCatalogIds);
            $this->assertSame($firstCatalogIds, ServiceCatalogEntry::query()->orderBy('type_request_id')->pluck('id')->all());
            $this->assertSame(33, TypeRequest::where('active', true)->count());
            $this->assertSame(33, ServiceCatalogEntry::where('status', 'published')->count());
            $this->assertSame(33, ServiceOpeningWindow::where('status', 'published')->count());
            $this->getJson('/api/type-requests')->assertOk()->assertJsonCount(31);
            $this->getJson('/api/service-catalog')->assertOk()->assertJsonCount(33)
                ->assertJsonFragment(['channel' => 'external']);
            $student = User::where('matricula', '20241TSIIG001')->firstOrFail();
            $inactiveType = TypeRequest::where('active', false)->firstOrFail();
            $this->getJson('/api/type-requests/'.$inactiveType->id.'/form')->assertNotFound();
            $this->actingAs($student, 'api')->postJson('/api/requests', [
                'type_id' => $inactiveType->id,
                'subject' => 'Tipo local legado',
                'description' => 'Não deve aceitar novas solicitações para tipos desativados.',
            ])->assertUnprocessable()->assertJsonValidationErrors('type_id');
            $externalTypeId = ServiceCatalogEntry::where('channel', 'external')->value('type_request_id');
            $this->actingAs($student, 'api')->postJson('/api/requests', [
                'type_id' => $externalTypeId,
                'subject' => 'Serviço externo de demonstração',
                'description' => 'Este pedido deve permanecer no Protocolo Geral.',
            ])->assertUnprocessable()->assertJsonPath('external_channel', true);
        } finally {
            config(['app.env' => $previousAppEnv]);
        }
    }

    public function test_demo_data_seeder_refuses_non_local_environment(): void
    {
        $this->expectException(\LogicException::class);

        $this->seed(DevDataSeeder::class);
    }

    public function test_local_demo_seeder_keeps_composite_type_active_when_it_has_an_open_draft(): void
    {
        $this->seed(DatabaseSeeder::class);
        $student = User::where('matricula', '20241TSIIG001')->firstOrFail();
        $type = TypeRequest::where('name', 'Comp. de Matrícula / Transferência de Turno')->firstOrFail();
        RequestDraft::create(['user_id' => $student->id, 'type_request_id' => $type->id, 'responses' => [], 'document_ids' => []]);
        $previousAppEnv = config('app.env');
        config(['app.env' => 'local']);

        try {
            $this->seed(DevDataSeeder::class);
        } finally {
            config(['app.env' => $previousAppEnv]);
        }

        $this->assertTrue($type->fresh()->active);
        $this->assertSame('published', ServiceCatalogEntry::where('type_request_id', $type->id)->value('status'));
        $this->getJson('/api/type-requests')->assertOk()->assertJsonFragment(['id' => $type->id]);
    }
}
