# Direção visual — Percursos acadêmicos

## Intenção

O Chat Request deve parecer um serviço acadêmico claro e próximo. O caminho de um requerimento é legível: o que foi recebido, em que etapa está e qual ação vem a seguir. A metáfora de percurso só aparece quando corresponde a dados reais do requerimento; não há mapas decorativos nem promessas de prazo.

## Tokens

| Papel | Valor |
| --- | --- |
| Verde principal | `#0B4A39` |
| Verde de ação | `#247451` |
| Fundo | `#F7F7F1` |
| Superfície | `#FFFFFF` |
| Superfície secundária | `#E8EFE6` |
| Texto | `#28372F` |
| Texto secundário | `#52635A` |
| Linha | `#D9E2DA` |
| Atenção | `#8A5A11` |
| Erro | `#A52D2D` |

Tipografia de interface: Atkinson Hyperlegible, para leitura em telas e formulários. Crimson Pro é reservada para títulos editoriais da página pública. A escala usa passos de 12, 14, 16, 20, 28, 36 e 56 px. O espaçamento parte de múltiplos de 4 px; controles usam raio de 10 px e painéis de 14 a 18 px.

## Aplicação

- Navegação familiar, consistente entre aluno e equipe, com o mesmo nome e mascote Jacaréu.
- A página pública explica o serviço e direciona a serviços ou autenticação; não inventa métricas ou recursos.
- O aluno mantém o requerimento como uma conversa guiada e retomável.
- A equipe recebe densidade operacional: filtros, tabelas e ações claramente organizados.
- Estados sempre têm texto, não dependem apenas da cor.
- Animações são curtas e discretas, respeitam `prefers-reduced-motion` e nunca escondem conteúdo.
- Em telas estreitas, tabelas e painéis não podem causar rolagem horizontal da página.

## Limites

Preservar rotas, permissões, conteúdo factual, contratos, validações e comportamento. Esta paleta é uma decisão do produto, não uma especificação oficial de marca do IFPE.
