---

paths:
- "apps/mobile/**"

---

# App do cliente (Expo)

- **Layout vem do Figma** (fileKey `KH18ZuKSIPAtkLL4c0WqAn`, página "📱 App · Cliente"). Use o fluxo design-to-code, compare com o screenshot e cite o nó no comentário do componente (ex.: `/** Card Reserva (39:135) */`).
- **Nada de valor solto:** cores, espaçamento, raio, sombra e tipografia saem de `src/theme.ts` (só os semânticos de `color`). Medida fixa do Figma fora da escala vira constante nomeada no topo do arquivo; estilo de texto novo entra em `typography` com comentário "fora da escala".
- **Tema claro apenas.** Ícones do `lucide-react-native`. SVGs do Figma ficam em `assets/shapes/` e entram como componente (react-native-svg-transformer), sem editar o arquivo baixado.
- **Componentes:** base em `src/ui.tsx` (Button com variantes, Field, PasswordField, Chip, BottomNav, Tabs, Segmented…) e cards em `src/cards.tsx`. Reaproveite antes de criar.
- **Dados reais, sem mock:** TanStack Query; consultas públicas por unidade com `unitPath(path, unit.id)` e telas de catálogo envolvidas em `UnitGate`.
- **Regras ficam na API:** horários, preços e prazos vêm da resposta (`localDate`, `localTime`, `pricing`); não calcule com o fuso do aparelho.
- **Segurança:** SecureStore só para refresh, tentativa incerta e preferências públicas (unidade, onboarding visto). Reserva/alteração sem resposta é recuperada com a mesma chave de idempotência (`src/booking.ts`, `src/appointments.ts`).
- Cada tela trata carregamento, vazio, erro com nova tentativa e acessibilidade (`accessibilityRole`, rótulos).
- Sem `any`. Verifique com `pnpm --filter @agendamento/mobile typecheck`, `test` e `build` (bundle Android). Sem emulador, diga que a tela não foi vista.
