---

paths:
- "apps/web/**"

---

# Painel (Next.js)

- Next.js 16 tem mudanças incompatíveis com versões antigas: consulte `apps/web/AGENTS.md` e `node_modules/next/dist/docs/` antes de usar APIs do framework.
- **Rotas:** App Router com grupos `(auth)` e `(panel)`; componentes de uma rota ficam em `_components/` ao lado dela.
- **UI:** componentes shadcn/ui em `components/ui/`; campos de formulário em `components/form/` com react-hook-form + Zod. Avisos com `sonner`.
- **Dados:** chamadas em `lib/*.ts`, hooks TanStack Query em `lib/hooks/use-*.ts` e chaves centralizadas em `lib/query-keys.ts`. A unidade ativa vem de `lib/unit-context.tsx` e entra na chave e no `?unitId=`.
- **Autorização:** proteção visual não substitui o `ManagerGuard` da API; trate 403/404 de unidade como estado da tela.
- **Valores:** use os helpers de `lib/currency.ts` (centavos) e `lib/schedule.ts`/`lib/agenda.ts` para datas civis; nunca o fuso do navegador como regra.
- Lógica pura nova ganha teste em `lib/*.test.ts` (`pnpm --filter @agendamento/web test`).
