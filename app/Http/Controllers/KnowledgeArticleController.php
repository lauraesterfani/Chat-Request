<?php

namespace App\Http\Controllers;

use App\Models\FormSchemaVersion;
use App\Models\KnowledgeArticle;
use App\Models\KnowledgeArticleVersion;
use App\Models\ResponseTemplate;
use App\Models\ServiceCatalogEntry;
use App\Models\StaffAdmin;
use App\Models\TypeRequest;
use App\Models\User;
use App\Services\RequestAccessService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class KnowledgeArticleController extends Controller
{
    public function index(Request $request)
    {
        return $this->publishedFeed($request, 'public');
    }

    /** Authenticated students get only published material explicitly intended for them. */
    public function authenticatedIndex(Request $request)
    {
        $student = Auth::guard('api')->user();
        abort_unless($student instanceof User && $student->isStudent(), 403);

        return $this->publishedFeed($request, 'authenticated');
    }

    private function publishedFeed(Request $request, string $audience)
    {
        $data = $request->validate([
            'q' => ['nullable', 'string', 'max:80'],
            'category' => ['nullable', 'string', 'max:100'],
        ]);

        $query = KnowledgeArticle::query()->with('publishedVersion')
            ->where(function (Builder $query) use ($audience): void {
                $query->where(function (Builder $versioned) use ($audience): void {
                    $versioned->whereNotNull('published_version_id')
                        ->where('publication_active', true)
                        ->whereHas('publishedVersion', fn (Builder $version) => $version
                            ->where('status', 'published')
                            ->where('audience', $audience));
                })->orWhere(function (Builder $legacy) use ($audience): void {
                    $legacy->whereNull('published_version_id')
                        ->where('status', 'published')
                        ->where('audience', $audience);
                });
            });

        if ($data['q'] ?? null) {
            $term = $data['q'];
            $query->where(function (Builder $search) use ($term): void {
                $search->whereHas('publishedVersion', fn (Builder $version) => $version
                    ->where('title', 'like', '%'.$term.'%')
                    ->orWhere('summary', 'like', '%'.$term.'%'))
                    ->orWhere(function (Builder $legacy) use ($term): void {
                        $legacy->whereNull('published_version_id')
                            ->where(fn (Builder $fields) => $fields->where('title', 'like', '%'.$term.'%')
                                ->orWhere('summary', 'like', '%'.$term.'%'));
                    });
            });
        }

        if ($data['category'] ?? null) {
            $category = $data['category'];
            $query->where(function (Builder $filter) use ($category): void {
                $filter->whereHas('publishedVersion', fn (Builder $version) => $version->where('category', $category))
                    ->orWhere(fn (Builder $legacy) => $legacy->whereNull('published_version_id')->where('category', $category));
            });
        }

        $articles = $query->orderByDesc('published_at')->get();
        $serviceIds = $articles->flatMap(fn (KnowledgeArticle $article) => $article->publishedVersion?->related_service_ids ?? $article->related_service_ids ?? [])->unique();
        $publicServiceIds = ServiceCatalogEntry::query()->where('status', 'published')->whereIn('type_request_id', $serviceIds)->select('type_request_id');
        $services = TypeRequest::query()->where('active', true)->whereIn('id', $publicServiceIds)->get(['id', 'name'])->keyBy('id');

        return response()->json($articles->map(function (KnowledgeArticle $article) use ($services): array {
            $version = $article->publishedVersion;
            $source = $version ?? $article;

            return [
                'id' => $article->id,
                'title' => $source->title,
                'summary' => $source->summary,
                'content' => $source->content,
                'category' => $source->category,
                'source_reference' => $source->source_reference,
                'published_at' => $source->published_at,
                'related_services' => collect($source->related_service_ids ?? [])->map(fn (string $id) => $services->get($id))->filter()->map(fn (TypeRequest $service) => [
                    'id' => $service->id, 'name' => $service->name,
                ])->values(),
            ];
        }));
    }

    /** Administrative listing includes working versions and the separate live publication. */
    public function adminIndex(Request $request)
    {
        $actor = $this->editor();
        $data = $request->validate([
            'q' => ['nullable', 'string', 'max:80'],
            'category' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(['draft', 'review', 'published', 'inactive'])],
            'audience' => ['nullable', Rule::in(['public', 'authenticated', 'internal'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $articles = KnowledgeArticle::query()
            ->with(['versions', 'publishedVersion'])
            ->when($data['q'] ?? null, fn ($query, $term) => $query->where(fn ($search) => $search
                ->where('title', 'like', '%'.$term.'%')
                ->orWhere('summary', 'like', '%'.$term.'%')))
            ->when($data['category'] ?? null, fn ($query, $category) => $query->where('category', $category))
            ->when($data['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->when($data['audience'] ?? null, fn ($query, $audience) => $query->where('audience', $audience))
            ->orderByDesc('updated_at')
            ->paginate($data['per_page'] ?? 25)
            ->withQueryString();

        $canPublish = $this->isGlobalPublisher($actor);
        $articles->getCollection()->transform(function (KnowledgeArticle $article) use ($canPublish): KnowledgeArticle {
            $article->setAttribute('can_publish', $canPublish);

            return $article;
        });

        return response()->json($articles);
    }

    /** Form options are limited to active services, published fields and templates visible to this editor. */
    public function editorOptions()
    {
        $actor = $this->editor();
        $sectors = app(RequestAccessService::class)->templateSectors($actor);
        $types = TypeRequest::query()->where('active', true)->orderBy('name')->get(['id', 'name']);
        $schemas = FormSchemaVersion::query()->whereIn('type_request_id', $types->pluck('id'))
            ->where('status', 'published')->orderByDesc('version')->get(['type_request_id', 'schema']);

        $fields = $schemas->groupBy('type_request_id')->map(function ($versions) use ($types): array {
            $schema = $versions->first()?->schema ?? [];
            $type = $types->firstWhere('id', $versions->first()?->type_request_id);

            return collect($schema['fields'] ?? [])->map(fn (array $field): array => [
                'key' => $field['key'], 'label' => $field['label'] ?? $field['key'],
                'type_request_id' => $type?->id, 'type_name' => $type?->name,
            ])->values()->all();
        })->values()->flatten(1);

        foreach ($types as $type) {
            if (! $schemas->contains('type_request_id', $type->id)) {
                $fields->push(['key' => 'subject', 'label' => 'Assunto', 'type_request_id' => $type->id, 'type_name' => $type->name]);
                $fields->push(['key' => 'description', 'label' => 'Descrição', 'type_request_id' => $type->id, 'type_name' => $type->name]);
            }
        }

        return response()->json([
            'services' => $types,
            'fields' => $fields->values(),
            'templates' => ResponseTemplate::query()->whereIn('sector', $sectors)->orderBy('title')->get(['id', 'title', 'sector', 'is_active']),
        ]);
    }

    public function store(Request $request)
    {
        $actor = $this->editor();
        $data = $this->data($request);
        $this->validateRelationships($data, $actor);
        if ($data['status'] !== 'draft') {
            throw ValidationException::withMessages(['status' => 'Artigos novos precisam começar como rascunho.']);
        }

        $article = DB::transaction(function () use ($actor, $data): KnowledgeArticle {
            $article = KnowledgeArticle::create($this->articleFields($data) + [
                'status' => 'draft',
                'updated_by' => $actor->id,
            ]);
            $this->appendVersion($article, $actor, 'draft', 'created');
            $article = $article->fresh()->load(['versions', 'publishedVersion']);
            $article->setAttribute('can_publish', $this->isGlobalPublisher($actor));

            return $article;
        });

        return response()->json($article, 201);
    }

    public function update(Request $request, KnowledgeArticle $knowledgeArticle)
    {
        $actor = $this->editor();
        $data = $this->data($request);
        $this->validateRelationships($data, $actor);

        $article = DB::transaction(function () use ($actor, $data, $knowledgeArticle): KnowledgeArticle {
            $article = KnowledgeArticle::query()->lockForUpdate()->findOrFail($knowledgeArticle->id);
            $nextStatus = $data['status'];
            $currentStatus = $article->status;

            if ($currentStatus === 'published' && ! $article->published_version_id) {
                $this->preserveLegacyPublication($article);
            }

            if ($nextStatus === 'review' && $currentStatus !== 'draft') {
                throw ValidationException::withMessages(['status' => 'Somente um rascunho pode ser enviado para revisão.']);
            }

            if ($nextStatus === 'published') {
                $this->globalPublisher($actor);
                if ($currentStatus !== 'review') {
                    throw ValidationException::withMessages(['status' => 'Publique somente uma versão que já esteja em revisão.']);
                }
                $this->assertContentUnchanged($article, $data);
                if (trim((string) ($data['source_reference'] ?? '')) === '') {
                    throw ValidationException::withMessages(['source_reference' => 'Informe a referência utilizada na revisão antes de publicar.']);
                }
                if (! ($data['publication_confirmed'] ?? false)) {
                    throw ValidationException::withMessages(['publication_confirmed' => 'Confirme explicitamente que revisou o conteúdo e que a publicação está autorizada.']);
                }
            }

            if ($nextStatus === 'inactive') {
                $this->globalPublisher($actor);
                if ($currentStatus === 'inactive') {
                    throw ValidationException::withMessages(['status' => 'O artigo já está desativado.']);
                }
                $this->assertContentUnchanged($article, $data);
            }

            $event = match ($nextStatus) {
                'review' => 'submitted_for_review',
                'published' => 'published',
                'inactive' => 'deactivated',
                default => 'draft_saved',
            };

            $reviewVersion = $nextStatus === 'published'
                ? $article->versions()->where('status', 'review')->latest('version')->first()
                : null;

            $article->fill($this->articleFields($data));
            $article->status = $nextStatus;
            $article->updated_by = $actor->id;

            if ($nextStatus === 'published') {
                $article->published_at = now()->utc();
                $article->publication_active = true;
            } elseif ($nextStatus === 'inactive') {
                $article->publication_active = false;
            }

            $article->save();
            $version = $this->appendVersion(
                article: $article,
                actor: $actor,
                status: $nextStatus,
                event: $event,
                publicationConfirmed: $nextStatus === 'published',
                reviewedBy: $nextStatus === 'published' ? $actor : null,
                publishedAt: $nextStatus === 'published' ? now()->utc() : null,
                authoredVersion: $reviewVersion,
            );

            if ($nextStatus === 'published') {
                $article->published_version_id = $version->id;
                $article->save();
            }

            $article = $article->fresh()->load(['versions', 'publishedVersion']);
            $article->setAttribute('can_publish', $this->isGlobalPublisher($actor));

            return $article;
        });

        return response()->json($article);
    }

    private function data(Request $request): array
    {
        return $request->validate([
            'title' => ['required', 'string', 'max:180'],
            'summary' => ['required', 'string', 'max:500'],
            'content' => ['required', 'string', 'max:20000'],
            'category' => ['nullable', 'string', 'max:100'],
            'audience' => ['required', Rule::in(['public', 'authenticated', 'internal'])],
            'source_reference' => ['nullable', 'string', 'max:255'],
            'status' => ['required', Rule::in(['draft', 'review', 'published', 'inactive'])],
            'publication_confirmed' => ['sometimes', 'boolean'],
            'updated_by' => ['prohibited'],
            'published_at' => ['prohibited'],
            'published_version_id' => ['prohibited'],
            'created_by' => ['prohibited'],
            'reviewed_by' => ['prohibited'],
            'acted_by' => ['prohibited'],
            'versions' => ['prohibited'],
            'related_service_ids' => ['sometimes', 'array', 'max:50'],
            'related_service_ids.*' => ['required', 'uuid', 'distinct'],
            'related_form_fields' => ['sometimes', 'array', 'max:100'],
            'related_form_fields.*.type_request_id' => ['required', 'uuid'],
            'related_form_fields.*.field_key' => ['required', 'string', 'max:100'],
            'related_template_ids' => ['sometimes', 'array', 'max:50'],
            'related_template_ids.*' => ['required', 'uuid', 'distinct'],
        ]);
    }

    private function validateRelationships(array $data, StaffAdmin $actor): void
    {
        $serviceIds = array_values(array_unique($data['related_service_ids'] ?? []));
        if (TypeRequest::query()->where('active', true)->whereIn('id', $serviceIds)->count() !== count($serviceIds)) {
            throw ValidationException::withMessages(['related_service_ids' => 'Selecione somente serviços ativos.']);
        }

        $templateIds = array_values(array_unique($data['related_template_ids'] ?? []));
        $sectors = app(RequestAccessService::class)->templateSectors($actor);
        if (ResponseTemplate::query()->whereIn('sector', $sectors)->whereIn('id', $templateIds)->count() !== count($templateIds)) {
            throw ValidationException::withMessages(['related_template_ids' => 'Uma resposta selecionada não está disponível para seu perfil.']);
        }

        $seenFields = [];
        foreach ($data['related_form_fields'] ?? [] as $reference) {
            $pair = $reference['type_request_id'].':'.$reference['field_key'];
            if (isset($seenFields[$pair])) {
                throw ValidationException::withMessages(['related_form_fields' => 'Não repita o mesmo campo.']);
            }
            $seenFields[$pair] = true;
            $type = TypeRequest::query()->where('active', true)->find($reference['type_request_id']);
            if (! $type) {
                throw ValidationException::withMessages(['related_form_fields' => 'Os campos devem pertencer a um serviço ativo.']);
            }
            $version = FormSchemaVersion::query()->where('type_request_id', $type->id)->where('status', 'published')->orderByDesc('version')->first();
            $schema = $version?->schema ?? ['fields' => [['key' => 'subject'], ['key' => 'description']]];
            if (! collect($schema['fields'] ?? [])->contains(fn (array $field) => ($field['key'] ?? null) === $reference['field_key'])) {
                throw ValidationException::withMessages(['related_form_fields' => 'O campo selecionado não pertence ao formulário publicado do serviço.']);
            }
        }
    }

    private function articleFields(array $data): array
    {
        return [
            'title' => trim($data['title']),
            'summary' => trim($data['summary']),
            'content' => trim($data['content']),
            'category' => isset($data['category']) ? trim($data['category']) : null,
            'audience' => $data['audience'],
            'source_reference' => isset($data['source_reference']) ? trim($data['source_reference']) : null,
            'related_service_ids' => array_values(array_unique($data['related_service_ids'] ?? [])),
            'related_form_fields' => array_values($data['related_form_fields'] ?? []),
            'related_template_ids' => array_values(array_unique($data['related_template_ids'] ?? [])),
        ];
    }

    private function assertContentUnchanged(KnowledgeArticle $article, array $data): void
    {
        foreach (['title', 'summary', 'content', 'category', 'audience', 'source_reference', 'related_service_ids', 'related_form_fields', 'related_template_ids'] as $field) {
            $submitted = $this->articleFields($data)[$field];
            $current = $article->getAttribute($field);
            if (in_array($field, ['related_service_ids', 'related_form_fields', 'related_template_ids'], true)) {
                $current ??= [];
            }
            if ($submitted !== $current) {
                throw ValidationException::withMessages([
                    $field => 'Para alterar o conteúdo, salve uma nova revisão como rascunho e envie-a novamente para revisão.',
                ]);
            }
        }
    }

    private function appendVersion(
        KnowledgeArticle $article,
        StaffAdmin $actor,
        string $status,
        string $event,
        bool $publicationConfirmed = false,
        ?StaffAdmin $reviewedBy = null,
        $publishedAt = null,
        ?KnowledgeArticleVersion $authoredVersion = null,
    ): KnowledgeArticleVersion {
        $version = ((int) $article->versions()->max('version')) + 1;
        $now = now()->utc();

        return KnowledgeArticleVersion::create([
            'knowledge_article_id' => $article->id,
            'version' => $version,
            'event' => $event,
            'status' => $status,
            'title' => $article->title,
            'summary' => $article->summary,
            'content' => $article->content,
            'category' => $article->category,
            'audience' => $article->audience,
            'source_reference' => $article->source_reference,
            'related_service_ids' => $article->related_service_ids ?? [],
            'related_form_fields' => $article->related_form_fields ?? [],
            'related_template_ids' => $article->related_template_ids ?? [],
            'created_by' => $authoredVersion?->created_by ?? $actor->id,
            'created_by_name' => $authoredVersion?->created_by_name ?? $actor->name,
            'reviewed_by' => $reviewedBy?->id,
            'reviewed_by_name' => $reviewedBy?->name,
            'acted_by' => $actor->id,
            'acted_by_name' => $actor->name,
            'publication_confirmed' => $publicationConfirmed,
            'publication_confirmed_at' => $publicationConfirmed ? $now : null,
            'published_at' => $publishedAt,
            'created_at' => $now,
        ]);
    }

    private function preserveLegacyPublication(KnowledgeArticle $article): void
    {
        $publicationDate = $article->published_at ?? $article->updated_at ?? $article->created_at ?? now()->utc();
        $version = KnowledgeArticleVersion::create([
            'knowledge_article_id' => $article->id,
            'version' => 1,
            'event' => 'legacy_publication_preserved',
            'status' => 'published',
            'title' => $article->title,
            'summary' => $article->summary,
            'content' => $article->content,
            'category' => $article->category,
            'audience' => $article->audience,
            'source_reference' => $article->source_reference,
            'related_service_ids' => $article->related_service_ids ?? [],
            'related_form_fields' => $article->related_form_fields ?? [],
            'related_template_ids' => $article->related_template_ids ?? [],
            'created_by' => null,
            'created_by_name' => null,
            'reviewed_by' => null,
            'reviewed_by_name' => null,
            'acted_by' => null,
            'acted_by_name' => null,
            'publication_confirmed' => false,
            'publication_confirmed_at' => null,
            'published_at' => $article->published_at,
            'created_at' => $publicationDate,
        ]);

        $article->published_version_id = $version->id;
        $article->publication_active = true;
        $article->save();
    }

    private function editor(): StaffAdmin
    {
        $actor = Auth::guard('staff_admins')->user();
        abort_unless(
            $actor instanceof StaffAdmin && $actor->isActive() && in_array($actor->role, ['admin', 'cradt'], true),
            403
        );

        return $actor;
    }

    private function globalPublisher(StaffAdmin $actor): StaffAdmin
    {
        abort_unless($this->isGlobalPublisher($actor), 403);

        return $actor;
    }

    private function isGlobalPublisher(StaffAdmin $actor): bool
    {
        return $actor->isActive() && $actor->role === 'admin' && ! $actor->accessScopes()->exists();
    }
}
