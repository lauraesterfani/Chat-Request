<?php

namespace Database\Seeders;

use App\Models\RequestDraft;
use App\Models\ServiceCatalogEntry;
use App\Models\ServiceOpeningWindow;
use App\Models\TypeRequest;
use Illuminate\Database\Seeder;
use LogicException;

class DevDataSeeder extends Seeder
{
    public function run(): void
    {
        if (config('app.env') !== 'local') {
            throw new LogicException('DevDataSeeder só pode ser executado em APP_ENV=local.');
        }

        $now = now();
        $reference = 'Demonstração local fictícia — não representa calendário acadêmico aprovado.';

        $additionalServices = [
            [
                'name' => 'Admissão por Transferência e Análise Curricular',
                'description' => 'Solicitação de admissão por transferência e análise curricular.',
                'requires_document' => true,
                'document_instructions' => 'O formulário de referência indica declaração de transferência, históricos escolares e ementas das disciplinas cursadas com aprovação.',
                'channel' => 'external',
            ],
            ['name' => 'Cancelamento de Disciplina (especifique)', 'description' => 'Informe a disciplina cujo cancelamento está solicitando.', 'requires_document' => false],
            ['name' => 'Certidão - Autenticidade (especifique)', 'description' => 'Informe o documento cuja autenticidade precisa ser certificada.', 'requires_document' => false],
            ['name' => 'Cópia Xerox de Documento (especifique)', 'description' => 'Informe qual documento deseja solicitar em cópia.', 'requires_document' => false],
            [
                'name' => 'Declaração de Colação de Grau e Tramitação de Diploma (curso tecnológico)',
                'description' => 'Solicitação de declaração de colação de grau e tramitação de diploma.',
                'requires_document' => true,
                'document_instructions' => 'O formulário de referência indica atestado médico, cópia da CTPS e declaração da empresa com o respectivo horário.',
            ],
            ['name' => 'Declaração de Monitoria', 'description' => 'Solicitação de declaração referente à atividade de monitoria.', 'requires_document' => false],
            ['name' => 'Declaração para Estágio - Conclusão Ano/Semestre', 'description' => 'Informe o ano e o semestre de conclusão para a declaração de estágio.', 'requires_document' => false],
            ['name' => 'Declaração Tramitação de Diploma (técnico)', 'description' => 'Solicitação de declaração sobre a tramitação do diploma de curso técnico.', 'requires_document' => false],
            ['name' => 'Matriz curricular', 'description' => 'Informe o curso e a matriz curricular que deseja consultar.', 'requires_document' => false],
            ['name' => 'Reintegração - Estágio, Relatório de Estágio ou TCC', 'description' => 'Informe se a reintegração solicitada é para estágio, entrega de relatório ou TCC.', 'requires_document' => false],
            [
                'name' => 'Reintegração para Cursar (Solicitar no Protocolo Geral)',
                'description' => 'Reintegração para cursar, encaminhada pelo Protocolo Geral conforme o formulário de referência.',
                'requires_document' => false,
                'channel' => 'external',
            ],
            ['name' => 'Solicitação de Conselho de Classe', 'description' => 'Descreva sua solicitação de conselho de classe.', 'requires_document' => false],
            ['name' => 'Lançamento de Nota', 'description' => 'Informe componente curricular, professor, período, turno e unidade avaliativa.', 'requires_document' => false],
            ['name' => 'Tempo de escolaridade', 'description' => 'Informe o período ou a informação de escolaridade que deseja solicitar.', 'requires_document' => false],
            ['name' => 'Outros (relatar em observações)', 'description' => 'Descreva a solicitação e inclua as observações necessárias.', 'requires_document' => false],
            ['name' => 'Complementação de Matrícula (especifique)', 'description' => 'Descreva a complementação de matrícula solicitada.', 'requires_document' => false],
            [
                'name' => 'Transferência de Turno (especifique turno)',
                'description' => 'Informe o turno para o qual solicita transferência.',
                'requires_document' => true,
                'document_instructions' => 'O formulário de referência indica atestado médico ou declaração da unidade militar.',
            ],
            ['name' => 'Certificado de Conclusão - Ano/Semestre', 'description' => 'Informe o ano e o semestre de conclusão.', 'requires_document' => false],
            ['name' => 'Diploma - 1ª ou 2ª via', 'description' => 'Informe se solicita primeira ou segunda via e o ano/semestre de conclusão.', 'requires_document' => false],
            ['name' => 'Revisão de Nota', 'description' => 'Informe componente curricular, professor, período, turno e unidade avaliativa.', 'requires_document' => false],
            ['name' => 'Revisão de Faltas', 'description' => 'Informe componente curricular, professor, período, turno e ano/semestre.', 'requires_document' => false],
        ];

        foreach ($additionalServices as $service) {
            TypeRequest::firstOrCreate(
                ['name' => $service['name']],
                [
                    'description' => $service['description'],
                    'requires_document' => $service['requires_document'],
                    'document_instructions' => $service['document_instructions'] ?? null,
                ]
            );
        }

        $compositeTypes = TypeRequest::whereIn('name', [
            'Comp. de Matrícula / Transferência de Turno',
            'Diploma / Certificado de Conclusão',
            'Revisão de Nota ou Faltas',
        ])->get();

        foreach ($compositeTypes as $type) {
            $hasOpenDraft = RequestDraft::query()->where('type_request_id', $type->id)
                ->whereNull('discarded_at')->whereNull('submitted_at')->exists();
            if ($hasOpenDraft) {
                continue;
            }

            $type->update(['active' => false]);
            ServiceCatalogEntry::query()->where('type_request_id', $type->id)
                ->where('audience', 'like', 'Demonstração local%')
                ->update(['status' => 'inactive']);
        }

        TypeRequest::query()->each(function (TypeRequest $type) use ($now, $reference): void {
            $externalChannel = in_array($type->name, [
                'Admissão por Transferência e Análise Curricular',
                'Reintegração para Cursar (Solicitar no Protocolo Geral)',
            ], true);

            ServiceCatalogEntry::firstOrCreate(
                ['type_request_id' => $type->id],
                [
                    'category' => 'Serviços acadêmicos — demonstração',
                    'audience' => 'Demonstração local; público real não configurado.',
                    'channel' => $externalChannel ? 'external' : 'digital',
                    'channel_instructions' => $externalChannel ? 'Solicitação pelo Protocolo Geral, conforme indicado no formulário de referência.' : null,
                    'responsible_sector' => 'Equipe de demonstração',
                    'normative_reference' => null,
                    'status' => $type->active ? 'published' : 'inactive',
                    'version' => 1,
                    'published_at' => $now,
                ]
            );

            if (! $type->active) {
                ServiceOpeningWindow::query()->where('type_request_id', $type->id)
                    ->where('source_reference', $reference)
                    ->update(['status' => 'draft']);

                return;
            }

            ServiceOpeningWindow::updateOrCreate(
                [
                    'type_request_id' => $type->id,
                    'campus_id' => null,
                    'course_id' => null,
                    'source_reference' => $reference,
                ],
                [
                    'starts_at' => $now->copy()->subDay()->utc(),
                    'ends_at' => $now->copy()->addYear()->utc(),
                    'timezone' => 'America/Recife',
                    'status' => 'published',
                    'timestamps_utc_normalized' => true,
                ]
            );
        });
    }
}
