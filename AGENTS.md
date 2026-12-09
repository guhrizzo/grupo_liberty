<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Formularios

Todos os campos de entrada que suportam o atributo placeholder devem ter um texto de exemplo ou uma dica curta. Mantenha também um rótulo visível para cada campo.
Os campos de seleção (selects) devem ter CSS próprio, alinhado ao tema claro e escuro do sistema, com foco visível e navegação por teclado.

## Alertas e confirmações

Nunca usar `alert()`, `confirm()` ou `prompt()` do navegador em nenhuma parte do site. Use sempre modais próprios (com tema claro/escuro, foco visível e fechar com Esc) para avisos, confirmações e entradas.

## Changelog

Toda alteração visível neste projeto (nova função, melhoria ou correção) entra no changelog (`constants/changelog.ts`) no mesmo commit da mudança. Veja o cabeçalho do arquivo para o formato. Vale para todos os projetos da Liberty: cada um mantém o seu changelog.
