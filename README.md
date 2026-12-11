# Chat Request

Aplicação acadêmica para abertura e acompanhamento de requerimentos do IFPE.

O objetivo atual é um MVP local para demonstração com dados sintéticos. Veja o [escopo e roteiro de validação do MVP](docs/ESCOPO_MVP.md); uso com dados reais e produção institucional seguem bloqueados pelas homologações descritas no [roadmap](ROADMAP_LANCAMENTO.md).

## Tecnologias

- Back-end: Laravel 12, PHP 8.2+, JWT e Eloquent.
- Front-end: Next.js 16, React 19, TypeScript e Tailwind CSS.
- Banco: SQLite para desenvolvimento e MySQL para ambientes compartilhados.

## Instalação

```bash
composer install
cp .env.example .env
php artisan key:generate
php artisan jwt:secret
php artisan migrate --seed
php artisan serve
```

Em outro terminal: `cd frontend && cp .env.example .env.local && npm install && npm run dev`. Para SQLite, crie `database/database.sqlite` e use `DB_CONNECTION=sqlite`; configure `DB_*` para MySQL. `LARAVEL_API_ORIGIN` em `frontend/.env.local` define a origem privada do proxy `/api` e `/storage`; em desenvolvimento ela pode permanecer em `http://127.0.0.1:8000`. Nunca use `migrate:fresh` em banco desconhecido.

### Contas fixas para desenvolvimento

Após `php artisan migrate --seed` em ambiente `local` ou `testing`, as contas fictícias abaixo ficam disponíveis. Rodar o seeder novamente preserva os IDs dos cursos e recria as senhas de teste. Essas contas **não são criadas em produção**. Use a mesma senha de desenvolvimento em todas: `ChatRequest-Teste2026!`.

| Perfil | Login |
| --- | --- |
| Aluno TSI | matrícula `20241TSIIG001` em `/login` |
| Aluno ADM | matrícula `20241ADMIG002` em `/login` |
| Coordenação TSI | `qa.coordenacao@example.test` em `/cradt-login` |
| CRADT | `qa.cradt@example.test` em `/cradt-login` |
| Administração | `qa.admin@example.test` em `/cradt-login` |
| Suporte técnico | `qa.staff@example.test` em `/cradt-login` |

Essas contas servem somente para validar fluxos. O suporte técnico não recebe acesso acadêmico automaticamente.

Em `APP_ENV=local`, `php artisan migrate --seed` cria 33 opções de serviço e entradas de catálogo de demonstração com base nos itens do formulário de referência, além de janelas fictícias. Dois serviços aparecem no catálogo como externos, com orientação para o Protocolo Geral, e não entram no formulário de envio digital; os outros 31 podem ser testados no Chat Request. O catálogo e o formulário avisam que nomes, canais, público e períodos são dados de demonstração e não regras institucionais aprovadas. Os 15 tipos-base permanecem no seeder geral; as opções adicionais e as janelas só são criadas localmente. Tipos compostos antigos são mantidos ativos quando há rascunhos abertos para preservar esse trabalho. Esse fixture não é executado em `testing` ou `production`.

O frontend tem seu manifesto e lockfile canônicos em `frontend/`; instale e execute comandos Node nesse diretório. Os antigos `package.json` e `package-lock.json` da raiz eram configurações duplicadas sem uso pelo CI ou pelo fluxo documentado e foram removidos para evitar duas árvores de dependências divergentes.

### Anexos e respostas prontas

Novos anexos são armazenados no disco privado e abertos pela API autenticada `GET /api/requests/{request}/documents/{document}`. O aluno acessa seus próprios anexos; a coordenação acessa os requerimentos do curso autorizado. Arquivos legados no disco público não são servidos pela API. Para migrá-los, faça backup e execute primeiro `php artisan documents:migrate-to-private` (simulação); use `--apply` somente em uma cópia autorizada após conferir o resultado.

Respostas pré-configuradas pertencem ao setor `CRADT` ou `COORDENACAO`. A lista de atendimento usa o setor atualmente responsável pelo requerimento; encaminhar um pedido altera as respostas disponíveis. O painel permite filtrar por setor e criar textos para o setor permitido ao perfil.

## Acesso de alunos

As contas de alunos são criadas ou importadas pela instituição; não há autocadastro público. O aluno entra em `POST /api/login` com `matricula` e `password`. A matrícula é normalizada para maiúsculas e sem espaços e segue o formato `AAAA` + período + curso + `IG` + número (por exemplo, `20241TSIIG0249`).

Contas com `must_change_password=true` recebem um JWT limitado: podem consultar o próprio estado, trocar a senha em `POST /api/auth/change-initial-password` e encerrar sessão, mas não acessam requerimentos, documentos ou chat. A troca exige `current_password`, `new_password` e `new_password_confirmation`; a nova senha requer oito caracteres, maiúscula, minúscula, número e símbolo. Após a troca, a API devolve um token renovado. Execute `php artisan migrate` para adicionar este controle a um ambiente existente.

## Testes e qualidade

`php artisan test`, `vendor/bin/pint --test`, `cd frontend && npm run lint`, `npx tsc --noEmit` e `npm run build`.

Para executar o fluxo de criação da Fase 7 em navegador contra Laravel e SQLite temporários isolados, use `scripts/run-phase7-api-e2e.sh`. O script migra e semeia somente um banco novo em `/tmp`, inicia API e frontend em portas dedicadas e encerra os servidores ao terminar. Os usuários do cenário são fictícios e marcados como contas de QA.

O workflow versionado em `.github/workflows/ci.yml` executa testes PHP, lint, TypeScript, build, Playwright, revisão de novas dependências em pull requests e varredura de segredos. O CI usa Node 24. O lint bloqueia erros, embora ainda reporte avisos; Pint permanece não bloqueante porque o baseline global falha em arquivos legados. A existência do workflow não comprova que ele foi executado ou exigido pelo GitHub.

O painel de métricas permite gerar XLSX e PDF sintéticos com dados agregados, sem identificadores ou conteúdo de requerimentos. Arquivos temporários ficam em storage privado, expiram e exigem revalidação do escopo no download. A documentação da Fase 10 descreve fórmulas, formatos e limites.

Alunos podem abrir solicitações autenticadas de acesso, correção ou avaliação de eliminação em `/requests/privacidade`. O protocolo não promete prazo legal nem executa exportação, correção histórica ou exclusão automática. O aviso institucional em `/privacidade` permanece pendente até o IFPE publicar uma versão aprovada.

## Perfis e estrutura

`student` acessa seus requerimentos; `coordenacao` acessa o curso autorizado; `cradt` e `admin` atendem os requerimentos permitidos. `staff` é técnico e não recebe acesso acadêmico automaticamente. Seeders usam dados fictícios em domínio `.test`.

Código principal: `app/Models`, `app/Http/Controllers`, `app/Policies`, `database`, `routes` e `frontend/app`. O proxy `/api` e `/storage` está em `frontend/next.config.mjs`.

## Chat e histórico

Cada requerimento possui histórico textual paginado em `GET /api/requests/{id}/messages`, envio em `POST /api/requests/{id}/messages` e marcação individual em `POST /api/requests/{id}/messages/read`. O limite é 2.000 caracteres; o remetente vem exclusivamente do JWT. O frontend atualiza por polling de 5 segundos enquanto a aba está visível. Requerimentos concluídos ou cancelados ficam somente para leitura. WebSockets, anexos no chat e notificações externas permanecem fora desta fase.

Regras institucionais ainda precisam de validação formal do IFPE. Consulte [ROADMAP_LANCAMENTO.md](ROADMAP_LANCAMENTO.md).

## Fluxo e linha do tempo

Requerimentos agora possuem setor responsável, resultado opcional e eventos persistentes. `GET /api/requests/{id}/events` exibe a linha do tempo; `POST /api/requests/{id}/forward` encaminha para setor autorizado com justificativa; `POST /api/requests/{id}/decision` registra decisão final, justificativa e resumo. Esta trilha registra o atendimento e não substitui auditoria institucional.

## Fase 5 — Prazos e filas (núcleo)

Políticas de SLA começam como rascunho e só podem ser ativadas por administração autorizada. Requerimentos novos preservam a versão da política ativa (quando houver), com metas em minutos corridos e indicadores server-side. A fila administrativa está disponível em `GET /api/admin/queue`; atribuição manual em `POST /api/requests/{id}/assign`; políticas em `GET/POST /api/sla-policies` e ativação em `POST /api/sla-policies/{id}/activate`. O prazo de 90 dias do formulário institucional não é usado como SLA. Calendários de expediente, pausas configuráveis, distribuição automática e notificações permanecem pendentes de homologação.

## Fase 6 — Notificações (núcleo implementado)

Notificações internas idempotentes são criadas para mensagens públicas da equipe e mudanças de status. A central usa `GET /api/notifications`, contador em `GET /api/notifications/count`, leitura individual em `POST /api/notifications/{id}/read`, leitura em lote em `POST /api/notifications/read-all` e preferências em `GET/PUT /api/notification-preferences`. O componente de sino faz polling leve e respeita o destinatário autenticado. E-mail é enfileirado apenas quando o usuário habilita a categoria; o transporte local/teste deve ser usado até haver SMTP homologado. WhatsApp, SMS, push e campanhas estão fora do escopo.

## Fase 7 — Editor de formulários

Perfis `admin` e `cradt` podem gerenciar tipos e formulários. Na tela de tipos, cada serviço pode ter uma regra opcional contra pedidos abertos repetidos: assunto e matrícula iguais dentro do prazo (1–365 dias). A regra fica desativada por padrão. A tela `/dashboard/admin/types/{typeId}/form` mostra versões, permite editar um rascunho, comparar mudanças com a versão publicada e testar uma prévia sem criar pedido real. Publique somente após preencher o resumo da mudança e conferir regras institucionais do serviço. A publicação substitui a versão ativa; versões anteriores e pedidos enviados permanecem preservados. Rascunhos de alunos em versão antiga exigem revisão antes de envio. A Fase 7 técnica foi concluída; a configuração de serviços e regras continua sujeita à homologação do IFPE.

Ao criar um rascunho, a API registra a matrícula ativa e o curso correspondente. Quando há mais de uma matrícula ativa, o aluno escolhe explicitamente o vínculo antes de salvar; o pedido enviado conserva esse snapshot mesmo que o perfil mude depois. Pedidos anteriores a esta migração não possuem snapshot histórico confiável.

Quando um formulário publicado muda, o aluno precisa revisar o rascunho antigo antes de continuar. A tela mostra quais respostas serão preservadas, quais não cabem na versão nova e quais campos obrigatórios precisam ser preenchidos. A atualização do rascunho é explícita e não envia o requerimento.

Anexos selecionados para serviços que exigem documento são enviados para armazenamento privado e vinculados ao rascunho antes do envio final. O aluno pode selecionar mais de um arquivo, vê-los ao reabrir, baixá-los ou removê-los da seleção. A remoção não apaga imediatamente o arquivo físico. Há uma [rotina de simulação e limpeza manual de órfãos](docs/DOCUMENT_CLEANUP.md), mas o prazo de retenção institucional ainda precisa ser definido.

O aluno pode abrir `/requests/drafts` para ver os próprios rascunhos, identificados pelo serviço e assunto, retomar um deles ou descartá-lo logicamente. `/requests/new?draft={id}` retoma apenas um rascunho pertencente ao aluno autenticado. O descarte não apaga automaticamente arquivos: limpeza e retenção aguardam política institucional.

## Fase 8 — Permissões por campus, curso e setor

Somente administração institucional irrestrita pode cadastrar campi, associar cursos e conceder escopos. Use `GET/POST /api/admin/campuses`, `PATCH /api/admin/campuses/{id}` e `PUT /api/admin/courses/{course}/campus`. A tela `/dashboard/admin/access-scopes` concede capacidades limitadas por campus, curso ou setor, com início, validade, justificativa e revogação preservada. A API aplica os limites às listas, filas, detalhes, anexos, chat, templates e indicadores. Uma coordenação sem concessões explícitas só vê pedidos com snapshot do curso vinculado à conta e atualmente sob o setor `COORDENACAO`; registros sem contexto histórico suficiente não são atribuídos pelo curso atual do aluno.

Como os campi reais ainda não foram fornecidos, a migração não cria registros institucionais fictícios. Depois de importar os campi e associar os cursos com os dados oficiais, execute `php artisan requests:unresolved-access-contexts` para listar IDs de pedidos legados sem curso ou campus histórico confirmado; a rotina é somente leitura e não apresenta dados pessoais.

## Fase 11 — Catálogo e orientações públicas

A página pública [`/servicos`](frontend/app/servicos/page.tsx) consulta `GET /api/service-catalog` e `GET /api/knowledge-articles`. Ela mostra somente conteúdos publicados pelo back-end, permite busca textual e filtro por categoria, diferencia atendimento digital de orientação para canal externo e preserva estados explícitos de carregamento, erro e lista vazia. As informações são conteúdo editorial sujeito à revisão/homologação institucional; a página não promete protocolo, prazo ou regra acadêmica que não tenham sido publicados e aprovados.

Os fluxos público, catálogo e área autenticada receberam atalho de teclado para conteúdo principal, foco visível, preferência por movimento reduzido e correção de reflow da página inicial em telas de 320 px. Essa cobertura é uma melhoria técnica localizada e não certifica conformidade WCAG institucional completa.
