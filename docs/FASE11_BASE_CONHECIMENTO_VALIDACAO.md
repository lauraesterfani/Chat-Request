# Fase 11 — Validação da base de conhecimento administrativa

## Escopo entregue nesta fatia

- Listagem administrativa paginada de artigos, com busca e filtros por situação, categoria e público. O endpoint está no grupo protegido por autenticação da equipe e papéis `admin`/`cradt`; artigos internos, rascunhos e itens em revisão não são incluídos na busca pública.
- Formulário administrativo para criar e revisar artigos como rascunho ou em revisão, publicar por ação explícita e desativar um artigo. O formulário aceita texto simples; conteúdo HTML não é executado.
- A publicação exige envio prévio para revisão e confirmação de um administrador global ativo sem escopos. Fonte/referência é texto informativo e não prova aprovação institucional.
- O atalho para a tela está disponível no menu administrativo.

## Evidências automatizadas

Execute no ambiente local com o banco de testes configurado:

```sh
php artisan test --filter=KnowledgeArticleTest
cd frontend
npx playwright test e2e/knowledge-admin.spec.ts --workers=1
npx tsc --noEmit
npm run build
```

O teste de API cobre separação de público/autenticado/interno nas rotas reais, criação em rascunho, sequência de revisão, publicação apenas por administrador global ativo sem escopos, snapshots preservados e bloqueio de conteúdo legado sem revisão. O teste de navegador cobre o fluxo editorial, confirmação, versões publicadas e pendentes, largura desktop/mobile, erros de console/rede e varredura automatizada Axe WCAG 2.1 AA. Axe não substitui revisão manual de teclado e leitor de tela.

## Limites e validação pendente

- Esta entrega não completa toda a Fase 11. Catálogo dos 33 serviços, sua proveniência, disponibilidade e calendário permanecem fora desta fatia.
- As migrations aditivas criam versões append-only com autor, ator, revisor, referência informada, estado, horário e snapshots dos vínculos com serviços, campos e respostas pré-configuradas. A tela administrativa seleciona relações usando opções autorizadas; os feeds de aluno exibem serviços relacionados. Retificação formal, revisão periódica, fontes controladas e governança por setor ainda exigem desenho institucional.
- A tela autenticada `/knowledge` consome o feed de orientações para alunos, com busca, filtros, estados de carregamento/erro/vazio e renderização como texto. O catálogo público permanece isolado e não consulta esse método; conteúdos internos nunca entram nesses feeds.
- A listagem e edição continuam disponíveis para `admin` e `cradt`; apenas admin global ativo sem escopos pode publicar/desativar. Não há escopo editorial por curso/setor. A confirmação registra a ação do administrador, mas não verifica nem prova aprovação institucional. Não cadastre orientações reais sem validação formal do setor responsável.
- A revisão manual por teclado e leitor de tela e inspeção visual por `frontend_qa` devem ser registradas antes de considerar esta interface validada visualmente.

## Revalidação local em 03/11/2026

- A tela `/knowledge` foi confirmada no código atual e `student-knowledge.spec.ts` passou em Chromium desktop/mobile; a nota anterior de que não existia tela estava desatualizada.
- `KnowledgeArticleTest`, `ServiceAvailabilityTest` e `ServiceCatalogTest`: **24 testes passaram, 180 assertions**.
- O seeder `local` publica 33 cartões fictícios de catálogo e janelas, correspondentes aos 33 itens do formulário PDF. Preserva tipos compostos antigos e rascunhos; repetição não duplica entradas nem substitui registros de catálogo existentes. QA visual confirmou 33 cartões no catálogo e 31 opções digitais no formulário em desktop/mobile; 2 serviços externos são mostrados apenas com orientação para o Protocolo Geral.
- `frontend/e2e/smoke.spec.ts`: **12/12 passaram** em Chromium desktop/mobile, incluindo a exibição do aviso quando `demo_mode=true`.
- E2E anteriores de catálogo/conhecimento/calendário passaram **16/16**. Nesta execução, os E2Es admin e aluno da base de conhecimento passaram **8/8** em Chromium desktop/mobile; APIs do navegador são fixtures simuladas. A primeira execução teve um timeout isolado durante compilação fria, que não se repetiu após aquecimento.
- A Fase 11 segue parcial quanto à aprovação institucional, fontes/governança editorial e acessibilidade assistiva. As relações editoriais estão implementadas; o catálogo local de 33 opções é fictício e não homologa conteúdo, canais, requisitos ou calendário.
