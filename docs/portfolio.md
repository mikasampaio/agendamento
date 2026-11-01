# Guia de avaliação, vídeo e currículo

## O que o recrutador pode experimentar

Hoje: código e execução local, seguindo o README. O gestor local é `gestor@barbearia.test`, senha fictícia `Gestor-local-2026!`; cadastrar dois clientes fictícios no app. Não há URL pública ou APK disponível comprovado. A futura demo pública terá [contas somente leitura](demo.md), catálogo e histórico; o fluxo com escrita será demonstrado localmente e no vídeo. Não prometer que o visitante consegue agendar em uma demo que bloqueia escritas.

A API pode ser explorada pelo Swagger local, pelo [OpenAPI versionado](openapi.json) e pelos cenários documentados do [Postman](../postman/README.md). A collection não substitui a suíte de concorrência nem cobre necessariamente toda rota do contrato.

O problema, público, implementação e instalação estão no [README](../README.md). [Arquitetura](architecture.md) explica decisões e custos. [Publicação](deployment.md) apresenta os provedores propostos, limites, variáveis externas, migrações e Android. São preparações, sem conta ou gasto contratado nesta entrega.

## Roteiro de vídeo curto (aproximadamente 3 minutos editados)

Gravar em ambiente **local com escrita**, banco fictício e duas contas de cliente. Tela dividida app/painel quando útil. Não mostrar `.env`, terminal com conexões, tokens, caixas pessoais ou senhas reais. Legendar as ações principais e os cortes de tempo. Este é um roteiro; nenhum arquivo de vídeo foi gravado ou publicado nesta entrega.

| Tempo     | Imagem e ação                                                                        | Narração sugerida                                                                                                                                               |
| --------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:15 | App e painel; título Barbearia Aurora                                                | “Projeto autoral para uma barbearia fictícia. Cliente agenda no app e gestor organiza a agenda no painel.”                                                      |
| 0:15–0:40 | Gestor cria serviço/profissional, habilita serviço e configura expediente            | “A configuração fica no painel. A API centraliza horários, duração, preços e permissões.”                                                                       |
| 0:40–1:05 | Cliente A escolhe serviço, profissional e horário, revisa e confirma                 | “A confirmação revalida disponibilidade e protege contra reservas simultâneas.”                                                                                 |
| 1:05–1:20 | Gestor filtra a data e abre a reserva e o histórico                                  | “A reserva aparece com o mesmo intervalo e os dados confirmados do serviço.”                                                                                    |
| 1:20–1:45 | Cliente A reagenda; gestor atualiza e mostra intervalo anterior/novo                 | “O reagendamento é atômico. Um conflito no destino mantém a reserva original.” Mostrar conflito somente se realmente reproduzido; não fabricar mensagem.        |
| 1:45–2:05 | Cliente A confirma cancelamento; cliente B seleciona o horário liberado e confirma   | “Cancelar preserva o registro e libera a disponibilidade. Outro cliente consegue ocupar o horário.”                                                             |
| 2:05–2:35 | Gestor cria reserva de balcão com nome/telefone; depois mostra conclusão e histórico | “Balcão não cria nem vincula conta pelo telefone. A conclusão só é permitida a partir do início.” Inserir corte de tempo explícito entre criação e conclusão.   |
| 2:35–3:00 | Mostrar execução real da suíte de integração e páginas de arquitetura/limitações     | “Testes com PostgreSQL exercitam concorrência, autorização e repetição de tentativas. Publicação, Android instalado e validação visual têm estado documentado.” |

Reservas novas precisam de pelo menos 1h de antecedência. Para filmar a conclusão, criar a reserva em uma primeira tomada e gravar o encerramento **após seu início real**, com pausa entre tomadas. Não alterar o relógio do servidor/banco para dar a entender atendimento imediato. A suíte automatizada usa relógio controlado para limites temporais; isso não prova um teste visual. Reagendamento/cancelamento do cliente precisam de 2h, portanto selecionar um horário suficientemente distante desde a primeira tomada. As consultas podem precisar de atualização explícita; não há sincronização em tempo real.

Antes de compartilhar, assistir ao vídeo, conferir legibilidade, legendas, dados fictícios e coerência dos horários. Incluir somente link real após upload e verificação em sessão sem login do autor.

## Descrição para currículo

> Desenvolvi um sistema de agendamento para uma barbearia fictícia, com aplicativo React Native/Expo, painel Next.js e API NestJS em TypeScript. Implementei autenticação e autorização, disponibilidade, agendamento, cancelamento, reagendamento e operação da agenda pelo gestor. Utilizei Prisma e PostgreSQL com transações, locks, constraints e idempotência, protegendo conflitos e tentativas repetidas com testes de integração em banco real. Documentei arquitetura, instalação e preparação de publicação, com CI para lint, tipos, testes e builds.

A descrição corresponde ao código e aos testes locais. Não usar “aplicativo publicado”, “produção validada”, “CI aprovado no GitHub”, volume de usuários, ganho comercial, redução percentual ou métricas de desempenho sem evidência posterior. O workflow está preparado; sua execução remota não foi acompanhada nesta entrega. Também não afirmar APK gerado apenas porque a exportação Expo passou.

## Verificação reproduzível e concorrência

Em ambiente local de teste, sem dados reais:

```bash
pnpm install --frozen-lockfile
pnpm env:setup
pnpm db:up
pnpm db:validate
pnpm db:migrate
pnpm db:seed
pnpm check
pnpm test:integration
pnpm docs:openapi
pnpm build
```

`pnpm check` inclui Biome, TypeScript e testes unitários dos três projetos. A integração compila a API e usa PostgreSQL e Mailpit reais. Arquivos são serializados para não disputar a configuração da unidade; as requisições concorrentes são disparadas simultaneamente **dentro** dos testes. Há casos de disputa pela criação e pelo destino do reagendamento, preservação da origem em conflito, cancelamento liberando agenda, política inclusiva de 2h, isolamento de proprietário, eventos idempotentes, ações do gestor e bloqueio da demo. Mocks isolados não são a evidência de transação/concorrência.

A suíte remove seus próprios registros fictícios; não usar a base pública/produção. O CI provisiona infraestrutura local com Compose, executa essas verificações, compara o OpenAPI regenerado ao versionado e guarda a exportação JS/assets Android por sete dias. Não executa deploy, EAS, publicação ou coleta de dados reais. O artefato Android de CI não é instalável.

## Evidências desta preparação

Os resultados e limitações desta rodada estão registrados abaixo após execução. A revisão anterior permanece em [integrated-review.md](integrated-review.md), com a distinção entre os clientes TypeScript exercitados por HTTP e telas que não foram operadas em dispositivo.

Não há usuários reais, operação comercial, receita ou métricas de resultado medidas. Preços do catálogo e contatos são fictícios. A demo compartilhada é uma apresentação técnica somente leitura, não uma ferramenta para receber reservas de um estabelecimento real.

### Resultado local em 01/11/2026

| Verificação       | Resultado efetivamente observado                                                                                                                                                       |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Instalação        | `pnpm install --frozen-lockfile` concluído; sem dependência de produção nova                                                                                                           |
| Infraestrutura    | PostgreSQL 17/Mailpit locais saudáveis; schema válido; seis migrações aplicadas, sem pendências                                                                                        |
| Qualidade         | `pnpm check` passou: lint, tipos, 18 testes unitários da API, 17 do app e quatro do painel                                                                                             |
| Integração        | `pnpm test:integration`: 48 testes passaram com banco real, incluindo demo somente leitura e os cenários anteriores de concorrência                                                    |
| Contrato          | `pnpm docs:openapi` gerado a partir do código, incluindo `/demo/status`                                                                                                                |
| Builds            | `pnpm build` passou para API, painel e exportação JS/assets Android; build adicional do painel com rewrite configurado também passou                                                   |
| Seed público      | Nova base local dedicada migrada; duas execuções preservaram três contas, uma reserva e dois eventos, sem duplicação                                                                   |
| Proxy local       | API/painel iniciados em portas de teste; login, cookies HttpOnly/Strict, consulta protegida, SSR, refresh, rejeição de Origin inválido, bloqueio de escrita e logout passaram por HTTP |
| Configuração Expo | Resolução da configuração local e de uma origem HTTPS de exemplo passou; modo EAS com origem HTTP do emulador foi rejeitado. Isso não executou EAS nem criou APK                       |

O sandbox impediu Docker e parte dos processos/rede de testes/build; as verificações necessárias foram concluídas fora dele. A primeira execução do novo teste HTTP falhou por e-mail de fixture com maiúsculas, foi corrigida e a suíte completa passou. A base local original foi preservada; a base fictícia dedicada de verificação também foi mantida.

**Não executado:** workflow remoto no GitHub, deploy nos provedores, restauração remota/backup gerenciado, SMTP externo, TLS/cookies em domínios reais, EAS Build/assinatura, instalação Android, gravação/upload de vídeo e navegação visual com teclado/leitor de tela/fontes grandes. O teste do proxy usou HTTP local e não comprova cookies Secure em HTTPS. As verificações locais não encerram essas pendências.
