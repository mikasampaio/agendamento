---
paths:
  - "apps/api/**"
---

# API (NestJS + Prisma)

- Siga primeiro a documentação oficial do NestJS na versão instalada (guards, pipes, `ConfigService`, `ThrottlerModule`, Swagger). Divergência precisa de motivo em `docs/architecture.md`.
- **Módulos por domínio:** `auth`, `catalog`, `availability`, `appointments`, `units`, `demo`. Controller fino; regra no service.
- **DTOs:** classe com schema Zod estático e o pipe de validação do domínio; rejeitar campos extras. Importar o DTO como valor (metadados de injeção).
- **OpenAPI:** cada endpoint usa um decorator composto do `http/*.openapi.ts` do domínio; controllers não importam `@nestjs/swagger` direto. Depois de mudar contrato, `pnpm docs:openapi`.
- **Unidade:** rotas públicas e de gestão por unidade exigem `?unitId=` (`UnitIdQuery`). Gestão valida acesso com `UnitAccess.managedUnit` a cada chamada; rotas por ID derivam a unidade do registro.
- **Banco:** toda mudança de schema tem migração versionada em `prisma/migrations/` (nunca `db push`). Concorrência e transação se testam com PostgreSQL real.
- **Valores:** dinheiro em centavos inteiros, instantes em UTC, datas civis e expediente no fuso da unidade.
- **Testes:** unitários em `src/*.test.ts` (`pnpm --filter @agendamento/api test`); integração em `test/*.test.mjs` contra a API compilada (`pnpm test:integration`, com `pnpm db:up` antes).
- `useImportType` fica desligado na API: não troque imports de classes injetadas por `import type`.
