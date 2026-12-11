<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TypeRequest extends Model
{
    use HasUuids;

    // ✨ ATUALIZADO: Incluindo os campos para a nova lógica de documentos
    protected $fillable = [
        'id',
        'name',
        'description',
        'active',
        'requires_document',
        'document_instructions',
        'duplicate_window_days',
        'duplicate_mode',
        'duplicate_rule_reference',
        'requires_decision',
    ];

    protected function casts(): array
    {
        return [
            'active' => 'boolean',
            'requires_document' => 'boolean',
            'duplicate_window_days' => 'integer',
            'requires_decision' => 'boolean',
        ];
    }

    /**
     * Relacionamento com as solicitações (requests).
     * Essencial para a trava de exclusão no Controller.
     */
    public function requests(): HasMany
    {
        // Certifique-se de que o Model Request existe e a FK é type_request_id
        return $this->hasMany(Request::class, 'type_id');
    }

    /**
     * Define quais tipos de documentos são exigidos para este tipo de requerimento.
     */
    public function typeDocuments(): BelongsToMany
    {
        return $this->belongsToMany(TypeDocument::class, 'type_request_documents');
    }

    /**
     * Templates disponíveis para respostas deste tipo de requerimento.
     */
    public function responseTemplates(): BelongsToMany
    {
        return $this->belongsToMany(ResponseTemplate::class, 'response_template_type_request');
    }
}
