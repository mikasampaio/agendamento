# Barbearia Aurora

Monorepo de portfólio: rede fictícia de barbearias **da mesma marca** com várias unidades (não é marketplace). App cliente Expo/React Native, painel Next.js, API NestJS e PostgreSQL/Prisma.

As regras permanentes de produto, segurança, dados e API estão em `AGENTS.md` e valem integralmente aqui:

@AGENTS.md

Regras por projeto ficam em `.claude/rules/` e carregam ao trabalhar nos arquivos de cada app.

## Onde está cada coisa

| Caminho              | Conteúdo                                                                        |
| -------------------- | ------------------------------------------------------------------------------- |
| `apps/api`           | NestJS 11 + Prisma 7. Autoridade de regras, preços, disponibilidade e status    |
| `apps/web`           | Painel do gestor, Next.js 16 (App Router), shadcn/ui, TanStack Query            |
| `apps/mobile`        | App do cliente, Expo SDK 55, expo-router, TanStack Query, SecureStore           |
| `docs/architecture.md` | Decisões aprovadas, custos e limites conhecidos, registrados por data         |
| `docs/session.md`    | Ciclo de sessão (rotação, revogação, replay)                                    |
| `docs/openapi.json`  | Contrato exportado; só muda via `pnpm docs:openapi`                             |
| `infra/`             | Compose local (PostgreSQL na porta 5434 e Mailpit)                              |

## Comandos

```bash
pnpm install --frozen-lockfile
pnpm env:setup             # cria os .env a partir dos exemplos
pnpm db:up && pnpm db:migrate && pnpm db:seed
pnpm dev                   # api, web e mobile em paralelo (ou dev:api, dev:web, dev:mobile)

pnpm lint                  # Biome, sem escrever; lint:fix aplica correções seguras
pnpm typecheck
pnpm test                  # unitários dos três projetos
pnpm test:integration      # API compilada contra PostgreSQL real
pnpm check                 # lint + typecheck + test (o mesmo do CI)
pnpm docs:openapi          # regenera docs/openapi.json
```

Para verificar só um projeto: `pnpm --filter @agendamento/<api|web|mobile> <script>`. O bundle do app sai com `pnpm --filter @agendamento/mobile build`.

## Como trabalhar aqui

- **Escopo:** só o que está autorizado em `AGENTS.md` e `docs/architecture.md`. Requisito ausente vira pergunta, não invenção. Diferencie decisão aprovada, proposta e pendência.
- **Decisões:** toda escolha de arquitetura ou desvio do Figma/da documentação oficial entra em `docs/architecture.md`, numa seção datada, com o motivo e o custo.
- **Verificação:** rode lint, typecheck e testes do que mudou antes de declarar pronto. Se o ambiente impediu algo (por exemplo, sem emulador para ver as telas), diga isso no relato em vez de dar como verificado.
- **Alterações locais do autor:** nunca apague, reverta ou sobrescreva arquivo com mudanças que não são suas sem pedir.
- **Estilo:** Biome na raiz. Separe blocos lógicos com linha em branco (preparação, consulta, validação, efeito, retorno) e preserve os espaçamentos existentes.

## Commits

- Conventional Commits em português, minúsculas e sem ponto final: `feat(mobile): ...`, `fix(api): ...`, `docs: ...`, `chore(deps): ...`. Escopos usados: `api`, `web`, `mobile`, `infra`, `deps`, `clients` (mais de um app).
- **Sem linha de coautoria** (`Co-Authored-By`) nem menção a ferramenta de IA na mensagem ou no PR.
- Um commit por assunto. Mudança grande vai em partes coerentes (dependências, API, painel, app, docs).
- Só faça commit ou push quando pedirem. Nunca versione `.env`, credenciais, tokens ou o build nativo (`apps/mobile/android/`, `apps/mobile/ios/`).
