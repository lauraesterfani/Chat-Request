<?php

use App\Http\Controllers\AuditRecordController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CampusController;
use App\Http\Controllers\CourseController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\EnrollmentController;
use App\Http\Controllers\FormSchemaController;
use App\Http\Controllers\KnowledgeArticleController;
use App\Http\Controllers\MessageController;
use App\Http\Controllers\MetricExportController;
use App\Http\Controllers\MetricsController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PrivacyDataRequestController;
use App\Http\Controllers\PrivacyNoticeController;
use App\Http\Controllers\RequestController;
use App\Http\Controllers\ResponseTemplateController;
use App\Http\Controllers\RetentionSimulationController;
use App\Http\Controllers\SatisfactionResponseController;
use App\Http\Controllers\ServiceCatalogController;
use App\Http\Controllers\ServiceOpeningWindowController;
use App\Http\Controllers\SlaPolicyController;
use App\Http\Controllers\StaffAccessScopeController;
use App\Http\Controllers\StaffAdminController;
use App\Http\Controllers\StaffController;
use App\Http\Controllers\TypeRequestController;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;

/*
|--------------------------------------------------------------------------
| ROTAS PÚBLICAS
|--------------------------------------------------------------------------
*/
Route::get('/', fn () => response()->json(['api' => 'Online', 'status' => 'OK']));
Route::get('/health', fn () => response()->json([
    'status' => 'ok',
    'demo_mode' => config('app.env') === 'local',
]));

Route::middleware(['auth:staff_admins', 'password.changed', 'role:staff'])->get('/health/detailed', function () {
    $dbOk = true;
    try {
        DB::connection()->getPdo();
    } catch (Throwable $e) {
        $dbOk = false;
    }
    $pendingJobs = 0;
    try {
        if (Schema::hasTable('jobs')) {
            $pendingJobs = DB::table('jobs')->count();
        }
    } catch (Throwable $e) {
    }

    return response()->json([
        'status' => $dbOk ? 'ok' : 'degraded',
        'checks' => [
            'database' => $dbOk,
            'queue_jobs' => ['pending' => $pendingJobs],
        ],
        'timestamp' => now()->toIso8601String(),
    ], $dbOk ? 200 : 503);
});

Route::post('/login', [AuthController::class, 'login']);
Route::post('/login/staff', [AuthController::class, 'loginStaff']);
Route::post('/validate-token', [EnrollmentController::class, 'validateToken']);

Route::get('/courses', [CourseController::class, 'index']);
Route::get('/type-requests', [TypeRequestController::class, 'index']);
Route::get('/service-catalog', [ServiceCatalogController::class, 'index']);
Route::get('/knowledge-articles', [KnowledgeArticleController::class, 'index']);
Route::get('/privacy-notice/current', [PrivacyNoticeController::class, 'current']);
Route::get('/type-requests/{typeId}/form', [FormSchemaController::class, 'published']);

Route::middleware(['auth:api', 'password.changed', 'role:student'])
    ->get('/knowledge-articles/authenticated', [KnowledgeArticleController::class, 'authenticatedIndex']);

/*
|--------------------------------------------------------------------------
| ROTAS AUTENTICADAS (Geral)
|--------------------------------------------------------------------------
*/
Route::middleware('auth:api,staff_admins')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/refresh', [AuthController::class, 'refresh']);

    Route::post('/auth/change-initial-password', [AuthController::class, 'changeInitialPassword'])
        ->middleware('auth:api');
});

Route::middleware(['auth:api,staff_admins', 'password.changed'])->group(function () {

    Route::get('/requests', [RequestController::class, 'index']);
    Route::get('/my-requests', [RequestController::class, 'index']);

    Route::post('/documents/upload', [DocumentController::class, 'upload']);
    Route::get('/requests/{requestModel}/documents/{document}', [DocumentController::class, 'show']);

    Route::post('/requests', [RequestController::class, 'store']);
    Route::post('/requests/duplicates/check', [RequestController::class, 'checkDuplicates']);
    Route::get('/enrollments/active', [FormSchemaController::class, 'activeEnrollments']);
    Route::get('/drafts', [FormSchemaController::class, 'drafts']);
    Route::get('/drafts/{draft}/documents/{document}', [DocumentController::class, 'showDraft']);
    Route::get('/drafts/{draft}/migration', [FormSchemaController::class, 'migrationPreview']);
    Route::post('/drafts/{draft}/migration', [FormSchemaController::class, 'migrateDraft']);
    Route::post('/drafts', [FormSchemaController::class, 'saveDraft']);
    Route::put('/drafts/{draft}', [FormSchemaController::class, 'saveDraft']);
    Route::delete('/drafts/{draft}', [FormSchemaController::class, 'discard']);

    Route::get('/staffs', [StaffController::class, 'index']);
});

Route::middleware(['auth:staff_admins', 'password.changed', 'role:admin'])->get('/admins', [StaffAdminController::class, 'admins']);

/*
|--------------------------------------------------------------------------
| Templates disponíveis no atendimento
|--------------------------------------------------------------------------
*/
Route::middleware(['auth:api,staff_admins', 'password.changed', 'role:admin,staff,cradt,coordenacao'])->group(function () {
    Route::get('/response-templates/active', [ResponseTemplateController::class, 'active']);
    Route::get('/admin/requests', [RequestController::class, 'index'])
        ->middleware('role:admin,cradt');
});

Route::middleware(['auth:staff_admins', 'password.changed', 'role:admin,cradt'])->group(function () {
    Route::get('/admin/type-requests', [TypeRequestController::class, 'adminIndex']);
    Route::post('/type-requests', [TypeRequestController::class, 'store']);
    Route::put('/type-requests/{id}', [TypeRequestController::class, 'update']);
    Route::delete('/type-requests/{id}', [TypeRequestController::class, 'destroy']);
    Route::get('/admin/knowledge-articles', [KnowledgeArticleController::class, 'adminIndex']);
    Route::get('/admin/knowledge-articles/editor-options', [KnowledgeArticleController::class, 'editorOptions']);
    Route::post('/admin/knowledge-articles', [KnowledgeArticleController::class, 'store']);
    Route::put('/admin/knowledge-articles/{knowledgeArticle}', [KnowledgeArticleController::class, 'update']);
    Route::get('/admin/service-opening-windows', [ServiceOpeningWindowController::class, 'index']);
    Route::post('/admin/service-opening-windows', [ServiceOpeningWindowController::class, 'store']);
    Route::put('/admin/service-opening-windows/{serviceOpeningWindow}', [ServiceOpeningWindowController::class, 'update']);
    Route::get('/admin/service-catalog', [ServiceCatalogController::class, 'adminIndex']);
    Route::post('/admin/service-catalog', [ServiceCatalogController::class, 'store']);
    Route::put('/admin/service-catalog/{serviceCatalogEntry}', [ServiceCatalogController::class, 'update']);
    Route::post('/type-requests/{typeId}/form-versions', [FormSchemaController::class, 'store']);
    Route::get('/type-requests/{typeId}/form-versions', [FormSchemaController::class, 'versions']);
    Route::put('/form-versions/{schemaVersion}', [FormSchemaController::class, 'update']);
    Route::post('/form-versions/{schemaVersion}/publish', [FormSchemaController::class, 'publish']);
    Route::get('/admin/queue', [RequestController::class, 'queue']);
    Route::post('/requests/{id}/assign', [RequestController::class, 'assign']);
    Route::get('/sla-policies', [SlaPolicyController::class, 'index']);
    Route::post('/sla-policies', [SlaPolicyController::class, 'store']);
    Route::post('/sla-policies/{slaPolicy}/activate', [SlaPolicyController::class, 'activate']);
});

Route::middleware(['auth:staff_admins', 'password.changed'])
    ->get('/audit-records', [AuditRecordController::class, 'index']);

Route::middleware(['auth:staff_admins', 'password.changed'])
    ->post('/admin/retention/simulate', RetentionSimulationController::class);

Route::middleware(['auth:staff_admins', 'password.changed'])
    ->prefix('admin/privacy-notices')->group(function (): void {
        Route::get('/', [PrivacyNoticeController::class, 'adminIndex']);
        Route::post('/', [PrivacyNoticeController::class, 'store']);
        Route::put('/{privacyNotice}', [PrivacyNoticeController::class, 'update']);
        Route::post('/{privacyNotice}/submit-review', [PrivacyNoticeController::class, 'submitForReview']);
        Route::post('/{privacyNotice}/return-to-draft', [PrivacyNoticeController::class, 'returnToDraft']);
        Route::post('/{privacyNotice}/publish', [PrivacyNoticeController::class, 'publish']);
        Route::post('/{privacyNotice}/new-version', [PrivacyNoticeController::class, 'newVersion']);
    });

/*
|--------------------------------------------------------------------------
| ROTAS EXCLUSIVAS DE T.I. (STAFF)
|--------------------------------------------------------------------------
*/
Route::middleware(['auth:api,staff_admins', 'password.changed', 'role:staff'])->group(function () {
    Route::post('/staffs', [StaffController::class, 'store']);
    Route::delete('/staffs/{id}', [StaffController::class, 'destroy']);
});

Route::middleware(['auth:api,staff_admins', 'password.changed', 'role:admin,staff,cradt,coordenacao'])->group(function () {
    Route::get('/response-templates', [ResponseTemplateController::class, 'index']);
    Route::get('/response-templates/{responseTemplate}', [ResponseTemplateController::class, 'show']);
    Route::post('/response-templates', [ResponseTemplateController::class, 'store']);
    Route::put('/response-templates/{responseTemplate}', [ResponseTemplateController::class, 'update']);
    Route::patch('/response-templates/{responseTemplate}/status', [ResponseTemplateController::class, 'updateStatus']);
});

Route::middleware(['auth:staff_admins', 'password.changed', 'role:admin'])->group(function () {
    Route::get('/admin/campuses', [CampusController::class, 'index']);
    Route::post('/admin/campuses', [CampusController::class, 'store']);
    Route::patch('/admin/campuses/{campus}', [CampusController::class, 'update']);
    Route::put('/admin/courses/{course}/campus', [CampusController::class, 'assignCourse']);
    Route::get('/staff-admins', [StaffAdminController::class, 'index']);
    Route::post('/staff-admins', [StaffAdminController::class, 'store']);
    Route::delete('/staff-admins/{id}', [StaffAdminController::class, 'destroy']);
    Route::patch('/staff-admins/{id}/status', [StaffAdminController::class, 'updateStatus']);
    Route::get('/staff-access-scopes/options', [StaffAccessScopeController::class, 'options']);
    Route::get('/staff-access-scopes', [StaffAccessScopeController::class, 'index']);
    Route::post('/staff-access-scopes', [StaffAccessScopeController::class, 'store']);
    Route::delete('/staff-access-scopes/{scope}', [StaffAccessScopeController::class, 'destroy']);
});

/*
|--------------------------------------------------------------------------
| ROTAS EXCLUSIVAS DA CRADT (ADMIN)
|--------------------------------------------------------------------------
*/
Route::middleware(['auth:api,staff_admins', 'password.changed'])->get('/requests/{id}', [RequestController::class, 'show']);
Route::middleware(['auth:api,staff_admins', 'password.changed'])->get('/requests/{id}/events', [RequestController::class, 'events']);

Route::middleware(['auth:api,staff_admins', 'password.changed'])->group(function () {
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::get('/notifications/count', [NotificationController::class, 'count']);
    Route::post('/notifications/{id}/read', [NotificationController::class, 'read']);
    Route::post('/notifications/read-all', [NotificationController::class, 'readAll']);
    Route::get('/notification-preferences', [NotificationController::class, 'preferences']);
    Route::put('/notification-preferences', [NotificationController::class, 'preferences']);
});

Route::middleware(['auth:api,staff_admins', 'password.changed'])->prefix('requests/{requestId}/messages')->group(function () {
    Route::get('/', [MessageController::class, 'index']);
    Route::post('/', [MessageController::class, 'store']);
    Route::post('/read', [MessageController::class, 'markRead']);
});

Route::middleware(['auth:api', 'password.changed'])->prefix('privacy/data-requests')->group(function () {
    Route::get('/', [PrivacyDataRequestController::class, 'index']);
    Route::post('/', [PrivacyDataRequestController::class, 'store']);
    Route::get('/{privacyDataRequest}', [PrivacyDataRequestController::class, 'showMine']);
});

Route::middleware(['auth:staff_admins', 'password.changed'])->prefix('admin/privacy/data-requests')->group(function () {
    Route::get('/', [PrivacyDataRequestController::class, 'adminIndex']);
    Route::get('/{privacyDataRequest}', [PrivacyDataRequestController::class, 'adminShow']);
    Route::patch('/{privacyDataRequest}', [PrivacyDataRequestController::class, 'transition']);
});

Route::middleware(['auth:api', 'password.changed'])->group(function () {
    Route::get('/requests/{id}/satisfaction', [SatisfactionResponseController::class, 'show']);
    Route::post('/requests/{id}/satisfaction', [SatisfactionResponseController::class, 'store']);
});

Route::middleware(['auth:api,staff_admins', 'password.changed', 'role:admin,cradt'])->group(function () {
    Route::get('/metrics/filters', [MetricsController::class, 'filters']);
    Route::get('/metrics', [MetricsController::class, 'index']);
    Route::post('/metrics/exports/{format}', [MetricExportController::class, 'store']);
    Route::get('/metrics/exports/{id}/download', [MetricExportController::class, 'download']);
    Route::put('/requests/{id}', [RequestController::class, 'update']);
    Route::post('/requests/{id}/forward', [RequestController::class, 'forward']);
    Route::post('/requests/{id}/return', [RequestController::class, 'returnToPrevious']);
    Route::post('/requests/{id}/decision', [RequestController::class, 'decision']);

    Route::get('/dashboard/requerimentos', [DashboardController::class, 'index']);
    Route::get('/dashboard/estatisticas', [DashboardController::class, 'index']);
    Route::get('/dashboard/graficos/status', [DashboardController::class, 'requerimentosPorStatus']);
    Route::get('/dashboard/graficos/cursos', [DashboardController::class, 'requerimentosPorCurso']);
});

/*
|--------------------------------------------------------------------------
| ROTAS DE REDEFINIÇÃO DE SENHA (Primeiro acesso)
|--------------------------------------------------------------------------
*/
Route::post('/reset-password', [AuthController::class, 'resetPassword'])
    ->middleware('auth:staff_admins');
