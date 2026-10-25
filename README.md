# Barbearia — portfólio mobile e front-end

Barbearia fictícia de uma unidade: app React Native/Expo, painel Next.js e API NestJS com PostgreSQL/Prisma. Fundação, autenticação, catálogo, profissionais, disponibilidade e criação/consulta, cancelamento e reagendamento estão implementados. Gestão do atendimento e pagamentos ficam para etapas posteriores.

## Requisitos

- Node **24.17.0**: `.nvmrc` (`nvm install && nvm use`).
- pnpm **11.8.0**: `npm install --global pnpm@11.8.0`.
- Docker Engine/Desktop com Compose v2 ou superior e suporte a `up --wait`.
- Android Emulator ou aparelho com Expo Go compatível com **SDK 55** ([distribuição Android](https://expo.dev/go)).

Nenhum serviço pago ou conta de nuvem é necessário. A primeira instalação precisa de internet. O build mobile atual exporta JavaScript/assets Android; não gera APK/AAB.

## Instalação

Na raiz:

```bash
pnpm install --frozen-lockfile
pnpm env:setup
pnpm db:up
pnpm db:validate
pnpm db:migrate
pnpm db:seed
pnpm check
pnpm test:integration
```

`env:setup` cria `.env` a partir dos quatro exemplos sem sobrescrever arquivos existentes. Quem já usava a fundação deve comparar seus `.env` com os exemplos atualizados e adicionar as variáveis SMTP. Usuário/senha do PostgreSQL e conta do seed são valores públicos, fictícios e exclusivos de demonstração local.

O Compose aguarda PostgreSQL e Mailpit saudáveis. PostgreSQL persiste dados em volume; `pnpm db:down` preserva esse volume. Não execute resets em um banco com dados que precise manter. As primeiras tabelas de domínio desta etapa são usuário, sessão, recuperação de senha e contadores de tentativas.

O cliente Prisma é gerado antes de dev/build/typecheck. Arquivos gerados não são versionados. Migrações são versionadas; não usamos `db push`.

## Iniciar

Em terminais separados:

```bash
pnpm dev:api
pnpm dev:web
pnpm dev:mobile
```

Ou `pnpm dev` para os três juntos. Terminais separados facilitam os controles interativos do Expo. Encerre com `Ctrl+C`.

- API: [saúde do processo](http://localhost:3001/health).
- Painel: [localhost:3000](http://localhost:3000), redireciona visitantes ao login.
- E-mail local: [Mailpit](http://localhost:8025).
- App: no terminal Expo, `a` abre o emulador; QR code abre o aparelho compatível na mesma rede.

### Conta do gestor demonstrativo

- E-mail: `gestor@barbearia.test`
- Senha: `Gestor-local-2026!`

O seed é idempotente: não redefine senhas nem promove contas existentes. Se o e-mail já pertencer a cliente, o seed falha em vez de elevar o privilégio. O seed demonstrativo é proibido com `NODE_ENV=production`. Não há endpoint de criação/promoção de gestor.

A API usa Argon2id para senhas via `argon2` (dependência nativa). O pacote inclui binários para plataformas comuns; ambientes sem binário compatível exigem compilação com as ferramentas indicadas no [projeto node-argon2](https://github.com/ranisalt/node-argon2#before-installing). O pnpm autoriza somente seu script de instalação necessário. Contas anteriores em scrypt são migradas no login válido, sem reset de banco.

Clientes criam a própria conta no app, com nome, e-mail, telefone e senha de 12 a 128 caracteres. O painel aceita apenas gestor; o app aceita apenas cliente.

## Testar recuperação de senha sem custo

1. Cadastre um cliente pelo app (ou use o gestor no painel).
2. Abra **Esqueci minha senha**, informe o e-mail e envie.
3. Abra o Mailpit em `http://localhost:8025` e consulte a mensagem recebida.
4. Use o link para a página de redefinição ou copie o código para **Já recebi o código** no app.
5. Defina a nova senha e entre novamente. O link/código dura 15 minutos, funciona uma vez e a troca revoga todas as sessões da conta.

O envio usa **SMTP real para uma caixa local de desenvolvimento**. O Mailpit captura mensagens; não as entrega em Gmail/Outlook ou outras caixas externas. Não é uma integração de produção. Para produção será preciso configurar SMTP real, remetente autorizado e URLs HTTPS; STARTTLS/TLS é exigido pelo transporte em produção. Não há provedor externo contratado nem entrega externa validada.

O token é colocado no fragmento do link web para evitar presença em URLs recebidas pelo servidor/access logs. A página remove o fragmento do histórico ao abrir. Em um build instalado, **Continuar no app** usa o esquema `barbearia://`; Expo Go pode exigir o código manual, pois não registra o esquema de um build próprio.

### Portas ocupadas e aparelho físico

- PostgreSQL: ajuste `POSTGRES_PORT` em `infra/.env` e a porta de `DATABASE_URL` na API.
- Mailpit: ajuste `MAILPIT_SMTP_PORT`/`MAILPIT_HTTP_PORT` em `infra/.env`; mantenha `SMTP_PORT` na API e `MAILPIT_TEST_URL` coerentes.
- Neste ambiente já havia outro Mailpit: foram usadas **1026** (SMTP) e **8026** (interface/testes), somente nos `.env` locais. Os exemplos usam 1025/8025.
- Android Emulator padrão usa `EXPO_PUBLIC_API_URL=http://10.0.2.2:3001`.
- Aparelho físico usa o IP do computador, como `http://192.168.1.20:3001`; mesma rede e firewall liberando 3001/8081. Reinicie Expo após alterar variáveis.
- `PASSWORD_RESET_URL` deve apontar a uma URL alcançável no dispositivo que abre o e-mail. Para teste no computador, mantenha `http://localhost:3000/reset-password`.

Portas do Compose são publicadas apenas no loopback do computador. Usuário/senha/nome do PostgreSQL são inicializados no primeiro volume: editar `.env` não altera um banco existente.

## Scripts

| Comando                                         | Finalidade                                                          |
| ----------------------------------------------- | ------------------------------------------------------------------- |
| `pnpm env:setup`                                | Criar ambientes sem sobrescrever                                    |
| `pnpm dev`                                      | API, painel e Metro                                                 |
| `pnpm dev:api` / `dev:web` / `dev:mobile`       | Desenvolvimento individual                                          |
| `pnpm build`                                    | Compilar API, painel e bundle Android                               |
| `pnpm lint` / `pnpm typecheck`                  | Biome: lint, formato e imports sem avisos / tipos nos três projetos |
| `pnpm test`                                     | Testes unitários backend e ciclo de sessão mobile, sem banco        |
| `pnpm lint:fix`                                 | Aplicar correções seguras, formato e organização de imports         |
| `pnpm format`                                   | Formatar arquivos com Biome                                         |
| `pnpm check`                                    | Lint, tipos e testes unitários                                      |
| `pnpm test:integration`                         | Compilar API e testar HTTP, PostgreSQL e SMTP Mailpit reais         |
| `pnpm db:up` / `pnpm db:down`                   | Iniciar/parar infraestrutura local preservando banco                |
| `pnpm docs:openapi`                             | Gerar o contrato OpenAPI dos controllers e schemas                  |
| `pnpm db:generate`                              | Gerar cliente Prisma                                                |
| `pnpm db:validate` / `db:migrate` / `db:status` | Validar schema / aplicar / consultar migrações                      |
| `pnpm db:seed`                                  | Criar gestor fictício sem alterar conta existente                   |

Com portas SMTP alternativas, adicione `MAILPIT_TEST_URL=http://127.0.0.1:8026` ao `.env` da API, ou execute `MAILPIT_TEST_URL=http://127.0.0.1:8026 pnpm test:integration`.

Depois do build, `pnpm --filter @agendamento/api start` e `pnpm --filter @agendamento/web start` iniciam os servidores compilados. Não rode build e start/test:integration simultaneamente: o build substitui `dist`/`.next`.

## Variáveis

| Arquivo            | Variáveis                                                                                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `infra/.env`       | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`, `MAILPIT_SMTP_PORT`, `MAILPIT_HTTP_PORT`                                                                             |
| `apps/api/.env`    | `HOST`, `PORT`, `WEB_ORIGIN`, `DATABASE_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`, `PASSWORD_RESET_URL`, `MAILPIT_TEST_URL` (somente teste) |
| `apps/web/.env`    | `NEXT_PUBLIC_API_URL`; opcional `API_INTERNAL_URL` para acesso da renderização server-side à mesma API                                                                                     |
| `apps/mobile/.env` | `EXPO_PUBLIC_API_URL`                                                                                                                                                                      |

`NEXT_PUBLIC_*` e `EXPO_PUBLIC_*` entram no bundle: nunca contêm segredos. O painel precisa usar o mesmo hostname da API (por exemplo, ambos `localhost`) para que o cookie também chegue à renderização do Next. A implantação futura deve manter painel/API no mesmo site e configurar domínio/caminhos de cookies deliberadamente se usar subdomínios distintos. Não misture `localhost` e `127.0.0.1` na navegação do painel.

## Sessões e testes

O [fluxo de sessão](docs/session.md) documenta endpoints, expiração, rotação, cookies, proteção CSRF, armazenamento seguro e comportamento offline. A [arquitetura](docs/architecture.md) registra decisões e custos. [AGENTS.md](AGENTS.md) orienta mudanças futuras.

CI sobe PostgreSQL/Mailpit, aplica migração/seed, executa tipos/lint/testes e compila os três projetos sem segredos externos. Testes HTTP criam contas com identificadores únicos e removem somente essas contas ao terminar; não redefinem o banco de desenvolvimento. Mensagens de teste ficam no Mailpit para inspeção.

Cobertura crítica: promoção indevida, cliente tentando gerir, cookies/origem, acesso e refresh expirados/inválidos/reutilizados, logout, reset concorrente de uso único com SMTP real, revogação de sessões, limite de tentativas, troca de conta no app e respostas atrasadas após logout.

O app ainda precisa de validação visual e do armazenamento nativo em emulador/aparelho Android. Testes de sessão executam o mesmo cliente TypeScript com armazenamento seguro substituído por uma implementação em memória; não equivalem a testar o KeyStore do dispositivo. A CI remota depende de publicar o repositório e não foi executada no GitHub nesta sessão.

### Verificação desta etapa

Passaram lint/tipos, testes unitários do backend e do cliente de sessão mobile e a suíte HTTP/integração com PostgreSQL e Mailpit reais. No navegador local foram verificados redirecionamento de visitante, login do gestor, logout propagado para outra aba e bloqueio de acesso direto após sair. Os três builds e a verificação de compatibilidade Expo também passaram. O armazenamento nativo e as telas do app ainda precisam de emulador/aparelho; não foi feita entrega SMTP externa.

## Collection para Postman

Importe a [collection da API](postman/Barbearia.postman_collection.json) e o [ambiente local](postman/Barbearia.local.postman_environment.json). Há captura automática de tokens, fluxo do gestor por cookies, testes de autorização/revogação e recuperação opcional pelo Mailpit. Consulte o [guia de execução](postman/README.md).

### Configuração da API

O `ConfigModule` oficial do Nest carrega o `.env` da API e valida as variáveis com Zod na inicialização. Configuração tipada fica nos grupos `app`, `database` e `mail`, fornecidos por `ConfigService`; serviços/controllers não leem `process.env` diretamente. O ambiente externo prevalece sobre o arquivo `.env`.

`NODE_ENV` aceita `development`, `test` ou `production`; `SMTP_SECURE` aceita somente `true`/`false`. Se houver autenticação SMTP, configure `SMTP_USER` e `SMTP_PASSWORD` em conjunto; ambos vazios são válidos para Mailpit. `WEB_ORIGIN` deve ser uma origem HTTP(S) sem caminho nem barra final. Produção exige URLs HTTPS e remetente/host SMTP explícitos. Erros listam as variáveis inválidas sem imprimir seus valores. Reinicie a API após mudar variáveis.

O seed e as ferramentas Prisma são processos independentes do Nest: usam `dotenv` no próprio ponto de entrada. O seed compartilha a validação da API e cria seu próprio cliente Prisma.

### Documentação Swagger

Com a API em desenvolvimento, consulte [Swagger UI](http://localhost:3001/docs) ou [OpenAPI JSON](http://localhost:3001/docs-json). A UI é somente consulta e essas rotas não são registradas em produção. Os cookies do painel são descritos com `ApiCookieAuth`/`addCookieAuth`; a autenticação real continua nas sessões e permissões do backend. Use painel ou Postman para executar login/renovação/logout.

Atualize a exportação versionada com `pnpm docs:openapi`. As entradas são documentadas a partir dos schemas Zod utilizados pela API. A geração não depende de uma conexão ativa ao banco, mas exige o ambiente da API configurado.

### Rate limit

As rotas sensíveis usam guards/decorators do `@nestjs/throttler`. As políticas ficam em `apps/api/src/rate-limit/throttler.config.ts`; login e renovação compartilham limites entre app e painel. O storage continua no PostgreSQL para preservar contadores após reinícios. Não foi adicionada infraestrutura ou migração de schema.

Ao exceder uma política, a API retorna 429 com `Retry-After` em segundos. O bloqueio dura o TTL configurado, sem ser prolongado por tentativas bloqueadas. Os limites e a semântica das janelas estão no [fluxo de sessão](docs/session.md#limite-de-tentativas).

## Catálogo e profissionais

Depois de atualizar o código, execute `pnpm db:migrate` e `pnpm db:seed`, reinicie a API e abra painel/app normalmente. Nenhuma variável ou serviço pago foi adicionado. O seed é idempotente, com IDs fixos: não sobrescreve nomes, preços, habilitações ou desativações feitas pelo gestor. Em um banco novo, cria:

| Serviço        | Valor    | Duração | Profissionais            |
| -------------- | -------- | ------- | ------------------------ |
| Corte clássico | R$ 45,00 | 30 min  | André Lima e Bruna Costa |
| Barba completa | R$ 35,00 | 20 min  | André Lima e Caio Santos |
| Corte e barba  | R$ 75,00 | 50 min  | André Lima e Bruna Costa |

A unidade fictícia é **Barbearia Aurora**, com endereço/telefone de demonstração e fuso `America/Sao_Paulo`. O contato do estabelecimento nesta entrega é o telefone; o app abre o discador do aparelho. O gestor pode editar todos esses dados no painel. O seed também cria expediente de segunda a sábado, das 09:00 às 12:00 e das 13:00 às 18:00, sem sobrescrever configurações existentes.

### Verificar painel → app

1. Entre no painel com o gestor do seed. Em **Catálogo e equipe**, edite um preço, uma duração ou um nome e salve.
2. No app, abra a página inicial e toque em **Atualizar catálogo**. Os dados também são consultados ao voltar à tela ou ao retomar o app.
3. Abra um serviço para ver detalhes e somente profissionais habilitados e ativos. A seleção consulta novamente a API; não cria agendamento.
4. Desative o serviço no painel. Atualize o app: ele sai da lista e seu link direto retorna indisponível.
5. Reative o serviço pela edição e desative um profissional ou desmarque sua habilitação. Atualize os detalhes: ele sai das opções; uma seleção antiga é rejeitada pela API.
6. No painel, os registros inativos continuam listados e podem ser reativados. Nenhuma operação de catálogo usa exclusão física.

A gestão está em `/management/catalog/*`; consultas públicas em `/catalog/*`. Dinheiro é enviado como inteiro em centavos, duração em minutos. O formulário do painel informa explicitamente a unidade dos valores. Nomes são limitados a 100 caracteres, descrições/apresentações a 2000; preço não negativo cabe em inteiro PostgreSQL e duração é de 1 a 1440 minutos. Estes são limites técnicos, sem regras de agenda.

`pnpm test:integration` cobre autorização por operação, CSRF por cookie, DTOs estritos, projeções públicas, atualização visível, preservação de registros, retirada de habilitações e edições concorrentes. A pasta 05 da collection Postman demonstra o fluxo de catálogo com dados próprios.

## Expediente e disponibilidade

O painel configura cada profissional com zero ou mais intervalos por dia e bloqueios excepcionais por data. Intervalos inválidos ou sobrepostos retornam 400. Uma configuração que colocaria uma reserva futura fora do expediente ou dentro de bloqueio retorna 409 e os conflitos para resolução manual; nada é salvo parcialmente.

O app consulta `GET /availability/policy` para obter o fuso, a data local e a janela, e `GET /availability/slots` com serviço, profissional e data. A API retorna início/fim em UTC e `localTime` já calculado em `America/Sao_Paulo`. Slots começam a cada 15 minutos, respeitam a duração integral, almoço, fechamento, bloqueios e reservas não canceladas. Início/fim são intervalos semiabertos, portanto um atendimento pode começar exatamente no fim de outro.

A antecedência mínima é inclusiva em 1 hora; o início do slot deve estar no máximo 30 dias de 24 horas após o relógio do servidor. A consulta é uma fotografia e **não garante reserva**. A confirmação sempre revalida disponibilidade na transação.

## Criar e consultar agendamentos

No app, escolha serviço, profissional, data e horário; revise nome, duração e preço antes de confirmar. A API calcula término e usa os valores atuais do serviço. Se preço, nome ou duração mudarem após a revisão, retorna conflito para o cliente revisar novamente. A reserva nasce como `CONFIRMED` e preserva a fotografia do serviço.

Um duplo toque ou repetição após timeout usa a mesma `Idempotency-Key`. Enquanto o resultado for incerto por falha de rede, o app guarda a tentativa no SecureStore e oferece **Recuperar tentativa sem duplicar** na revisão e em **Meus agendamentos**. Uma chave repetida com o mesmo corpo retorna a mesma reserva; com corpo diferente, retorna 409. Erros determinísticos liberam a tentativa para uma nova escolha.

O app lista próximos, histórico e detalhes somente da conta autenticada. O painel mostra a agenda diária, permite filtrar por profissional e atualiza manualmente, ao ganhar foco e a cada 30 segundos enquanto visível. O polling foi escolhido no lugar de WebSocket porque uma unidade e um painel não justificam infraestrutura de tempo real nesta etapa.

No PostgreSQL, constraints de exclusão com `btree_gist` impedem sobreposição de intervalos por profissional e por cliente, inclusive sob concorrência. Atendimento consecutivo é permitido porque o fim é exclusivo. Reserva, evento de criação e resultado idempotente são gravados na mesma transação. A migração `202610250004_appointments` habilita a extensão, portanto a hospedagem futura precisa oferecer `btree_gist`.

O teste `apps/api/test/appointments.test.mjs`, incluído em `pnpm test:integration`, usa PostgreSQL real e cobre duas confirmações simultâneas, sobreposição parcial, idempotência, propriedade, manipulação do corpo, snapshots e agenda do gestor. Mocks não substituem essa verificação.


## Cancelamento e reagendamento

No app, abra os detalhes de uma reserva confirmada para cancelar (com confirmação) ou buscar e revisar um novo horário. Cliente age somente sobre reservas próprias até exatamente duas horas antes do início; fora do prazo, entre em contato com o estabelecimento. No painel, as ações ficam no detalhe da agenda e exigem motivo; gestor pode alterar antes do início. O histórico mostra responsável, motivo e intervalos anterior/novo no fuso da unidade.

| Método e rota                                            | Uso                                                                  |
| -------------------------------------------------------- | -------------------------------------------------------------------- |
| `GET /appointments/:id/slots?date=AAAA-MM-DD`            | Novos horários com duração preservada; proprietário autenticado      |
| `POST /appointments/:id/cancel`                          | Corpo `{ "reason": "opcional" }` ou `{}`                             |
| `POST /appointments/:id/reschedule`                      | Corpo `{ "startAt": "instante ISO com fuso", "reason": "opcional" }` |
| `GET /management/appointments/:id/slots?date=AAAA-MM-DD` | Busca protegida por ManagerGuard                                     |
| `POST /management/appointments/:id/cancel`               | Cancelamento com motivo obrigatório                                  |
| `POST /management/appointments/:id/reschedule`           | Reagendamento com motivo obrigatório                                 |

Todos os POSTs de alteração exigem `Idempotency-Key`; escritas por cookie exigem Origin do painel. Reutilize chave e corpo após falha de rede. `409 CHANGE_DEADLINE_EXPIRED` indica prazo vencido; `SLOT_UNAVAILABLE`/`CLIENT_TIME_CONFLICT` indicam conflito; `IDEMPOTENCY_KEY_REUSED` indica conteúdo diferente para uma chave já usada. Cancelar novamente não duplica efeitos. Reagendar é atômico: falha conserva a reserva original. Serviço, profissional, preço e duração permanecem os contratados; destino segue a janela de disponibilidade de 1h a 30 dias.

O app oferece recuperação da tentativa incerta em Meus agendamentos e no detalhe. O painel mantém a chave em memória: mantenha a página aberta para recuperar o resultado. Após recuperar, consulte os detalhes atualizados. Não há novas variáveis nem dependências. A migração é aplicada com `pnpm db:migrate`; `pnpm test:integration` cobre as garantias com PostgreSQL real.
