---

paths:
- "apps/mobile/**"

---

# App do cliente (Expo)

- **Layout vem do Figma** (fileKey `KH18ZuKSIPAtkLL4c0WqAn`, página "📱 App · Cliente"). Use o fluxo design-to-code, compare com o screenshot e cite o nó no comentário do componente (ex.: `/** Card Reserva (39:135) */`).
- **Nada de valor solto:** cores, espaçamento, raio, sombra e tipografia saem de `src/theme.ts` (só os semânticos de `color`). Medida fixa do Figma fora da escala vira constante nomeada no topo do arquivo; estilo de texto novo entra em `typography` com comentário "fora da escala".
- **Tema claro apenas.** Ícones do `lucide-react-native`. SVGs do Figma ficam em `assets/shapes/` e entram como componente (react-native-svg-transformer), sem editar o arquivo baixado.
- **Camadas em `src/` (incremental, decisão em `docs/architecture.md` 28/11/2026):** `features/<tela>/` para componentes e hook de uma tela (um por arquivo kebab-case, barrel `index.ts`); `components/` para componentes gerais não-feature (primitivos em `components/ui/` conforme o `ui.tsx` for desmembrado); `hooks/` para hooks gerais; `services/` para consumo de API (cliente HTTP, tipos e funções de busca); `lib/` para utilitários puros não-feature (datas, texto, promoção, flags). Reaproveite antes de criar; a rota em `app/` só compõe, não declara componentes nem chama `fetch`/`publicRequest` inline (isso vai para `services/`).
- **Componentes existentes:** primitivos em `src/components/ui/` (Button, Field, PasswordField, Chip, FloatingTabBar, Tabs, Segmented, Section…; um por arquivo, `StyleSheet` compartilhada em `styles.ts`, barrel `index.ts`), cards em `src/components/cards/`, gerais em `src/components/` (`Price`, `RetryNotice`…).
- **Handlers de ação com prefixo `on`:** props/callbacks de ação são `onChoose`, `onConfirm`, `onSubmit`, `onRetry`… (o `onPress` dos primitivos do RN permanece).
- **Abas:** navegação por abas é o `<Tabs>` do Expo Router em `app/(tabs)/_layout.tsx`, com a pílula flutuante como `tabBar` customizado (`FloatingTabBar`); a aba ativa vem de `usePathname`, não de prop. Telas de aba ficam em `(tabs)/`; drill-downs (profissionais, serviços, detalhes) são empilhados pelo Stack raiz, sem a pílula, e reservam espaço só quando mostram a barra (`BOTTOM_NAV_SPACE`). Decisão em `docs/architecture.md` (28/11/2026).
- **Dados reais, sem mock:** TanStack Query; consultas públicas por unidade com `unitPath(path, unit.id)` e telas de catálogo envolvidas em `UnitGate`.
- **Regras ficam na API:** horários, preços e prazos vêm da resposta (`localDate`, `localTime`, `pricing`); não calcule com o fuso do aparelho.
- **Header:** o `app/_layout.tsx` já define `headerShown:false` para todas as telas; não repita `<Stack.Screen options={{ headerShown:false }} />` (só use `<Stack.Screen>` para opções próprias, ex.: `gestureEnabled`).
- **Segurança:** SecureStore só para refresh, tentativa incerta e preferências públicas (unidade, onboarding visto). Reserva/alteração sem resposta é recuperada com a mesma chave de idempotência (`src/hooks/use-booking.ts`, `src/services/appointments.ts`).
- Cada tela trata carregamento, vazio, erro com nova tentativa e acessibilidade (`accessibilityRole`, rótulos).
- Sem `any`. Verifique com `pnpm --filter @agendamento/mobile typecheck`, `test` e `build` (bundle Android). Sem emulador, diga que a tela não foi vista.
