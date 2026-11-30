# Barbearia Aurora

**Aplicativo de agendamento para clientes, painel de gestão e API com regras centralizadas.**

Projeto autoral de portfólio para uma rede fictícia de barbearias da mesma marca, em evolução de uma para múltiplas unidades. O cliente consulta serviços e profissionais, escolhe um horário e gerencia seus agendamentos pelo aplicativo. O gestor mantém catálogo, equipe, expediente e agenda em um painel web.

A implementação reúne **React Native com Expo**, **Next.js**, **NestJS** e **PostgreSQL com Prisma** em um monorepo TypeScript. O foco técnico está na integração entre interfaces e API, no ciclo seguro de sessão e na consistência dos agendamentos diante de requisições simultâneas e falhas de conexão.

**Estado atual:** autenticação, catálogo, disponibilidade, criação, consulta, cancelamento e reagendamento implementados nos três projetos, além de criação manual e encerramento de atendimentos no painel. A execução é local; publicação e validação completa em aparelho Android permanecem pendentes. Trata-se de uma demonstração, sem operação comercial ou métricas de usuários reais.

[Funcionalidades](#funcionalidades) · [Arquitetura](#arquitetura) · [Decisões técnicas](#decisões-técnicas) · [Execução local](#execução-local) · [Testes](#testes-e-qualidade) · [Documentação](#documentação)

## Avaliação do portfólio

**Problema e público:** clientes precisam encontrar horários e administrar suas reservas; o gestor precisa manter expediente e organizar os atendimentos de uma única barbearia. O projeto demonstra esse fluxo com dados fictícios, sem clientes reais ou resultados comerciais medidos.

| Situação         | Evidência disponível                                                                                                                    |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Publicado        | Nenhum deploy público, APK/AAB ou vídeo publicado foi comprovado nesta entrega                                                          |
| Disponível agora | Código, execução local completa, OpenAPI e testes automatizados                                                                         |
| Preparado        | Demo somente leitura, seed dedicado, configuração de produção/proxy, perfis EAS e roteiro de vídeo                                      |
| Pendente         | Contas e configuração dos provedores, publicação, assinatura/instalação Android e testes visuais/acessibilidade em navegador e aparelho |

**Para experimentar agora:** execute os passos de instalação abaixo, entre no painel com o gestor local e cadastre dois clientes fictícios no app. O [roteiro de avaliação e vídeo](docs/portfolio.md) conecta app e painel. Para uma futura demo pública, as [contas limitadas e restauração](docs/demo.md) estão preparadas; ainda não existe um link de acesso público verificado.

Antes de publicar, revisar a [proposta de serviços, custos, configurações externas e migrações](docs/deployment.md). Nenhuma contratação ou publicação é automática. A descrição de currículo e as limitações verificadas estão em [docs/portfolio.md](docs/portfolio.md).

## Funcionalidades

| Área                    | Aplicativo do cliente                                                       | Painel do gestor                                                                       |
| ----------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Conta                   | Cadastro, login, edição de perfil, logout e recuperação de senha            | Login restrito ao gestor, logout e recuperação de senha                                |
| Estabelecimento         | Consulta de endereço, telefone e contato pelo discador                      | Edição dos dados da unidade e do fuso horário                                          |
| Catálogo                | Serviços ativos com descrição, preço e duração                              | Criação, edição, ativação e desativação de serviços                                    |
| Profissionais           | Consulta dos profissionais ativos habilitados para o serviço                | Gestão de profissionais e habilitações por serviço                                     |
| Disponibilidade         | Busca de horários por serviço, profissional e data                          | Configuração de expediente semanal e bloqueios excepcionais                            |
| Agendamentos            | Revisão e confirmação, próximos agendamentos, histórico e detalhes próprios | Agenda diária, filtros por profissional/status, paginação e detalhes do cliente        |
| Cancelamento            | Confirmação da ação e orientação quando o prazo vence                       | Cancelamento antes do início, com motivo obrigatório                                   |
| Reagendamento           | Escolha de novo horário, revisão e resultado                                | Reagendamento antes do início, com motivo obrigatório                                  |
| Operação diária         | Consulta do estado da própria reserva                                       | Criação manual para cliente cadastrado ou balcão; marcação de concluído/não compareceu |
| Histórico de alterações | Consulta do estado atualizado da reserva                                    | Responsável, motivo e intervalos anterior e novo                                       |
| Falhas de conexão       | Recuperação de tentativa incerta de criação ou alteração                    | Recuperação da alteração incerta enquanto a página permanece aberta                    |

As interfaces incluem estados de carregamento, vazio, erro e recuperação, além de rótulos de acessibilidade. A validação visual e de acessibilidade em dispositivo ainda precisa ser concluída.

## Arquitetura

```mermaid
flowchart LR
    Cliente[Cliente — App Expo / React Native] -->|REST / Bearer| API[API NestJS]
    Gestor[Gestor — Painel Next.js] -->|REST / Cookies HttpOnly| API
    API -->|Prisma / transações| Banco[(PostgreSQL)]
    API -->|SMTP de desenvolvimento| Mailpit[Mailpit — captura local de e-mail]
```

A API é a autoridade para identidade, permissões, preços, duração, disponibilidade e status. App e painel consomem contratos HTTP e mantêm componentes próprios, sem importar o schema Prisma nem reproduzir as regras de agenda.

O backend é um monólito modular: autenticação, sessões, recuperação de senha, catálogo, disponibilidade e agendamentos têm responsabilidades separadas. A solução usa um único PostgreSQL, sem microsserviços, filas ou infraestrutura paga.

### Organização do repositório

```text
apps/
├── mobile/          # App Expo, rotas e cliente de sessão
├── web/             # Painel Next.js com App Router
└── api/
    ├── src/         # Módulos NestJS, DTOs, guards e testes unitários
    ├── prisma/      # Schema, migrações SQL e seed demonstrativo
    └── test/        # Testes HTTP e de integração com PostgreSQL
infra/               # Compose para PostgreSQL e Mailpit
docs/                # Arquitetura, sessões e OpenAPI exportado
postman/             # Collection, ambiente e guia de execução
scripts/             # Preparação dos ambientes locais
.github/workflows/   # Pipeline de integração contínua
```

### Tecnologias

| Camada       | Tecnologias                                                 | Aplicação no projeto                                               |
| ------------ | ----------------------------------------------------------- | ------------------------------------------------------------------ |
| Mobile       | React Native 0.83, Expo SDK 55, Expo Router, TanStack Query | Navegação, consultas de catálogo e interface do cliente            |
| Web          | Next.js 16, React 19, App Router                            | Painel e proteção de acesso às páginas de gestão                   |
| API          | NestJS 11, TypeScript estrito, Zod                          | Módulos, injeção de dependência e validação de entradas em runtime |
| Persistência | PostgreSQL 17.7, Prisma 7                                   | Migrações, transações e constraints contra sobreposição            |
| Autenticação | Sessões opacas, Argon2id, Expo SecureStore                  | Senhas, rotação/revogação de sessões e armazenamento seguro mobile |
| Contrato     | OpenAPI, Swagger UI, Postman                                | Documentação dos endpoints e execução de cenários HTTP             |
| Qualidade    | Biome, TypeScript, node:test, GitHub Actions                | Análise estática, testes e pipeline de build                       |
| Ambiente     | Node.js 24.17.0, pnpm 11.8.0, Docker Compose, Mailpit       | Instalação reproduzível, banco e e-mail de desenvolvimento         |

As versões e dependências efetivas estão nos `package.json` e em [pnpm-lock.yaml](pnpm-lock.yaml).

## Decisões técnicas

### Agendamentos sem sobreposição

Criação e alterações usam transações e locks de cliente e profissional. A API revalida catálogo, expediente, bloqueios e conflitos durante a confirmação. Consultar um horário disponível não cria uma reserva temporária nem garante sua confirmação.

O PostgreSQL aplica constraints de exclusão com `btree_gist` para impedir sobreposição por profissional e por cliente. Os intervalos têm início incluso e fim exclusivo: uma reserva pode começar exatamente quando outra termina.

**Motivo da escolha:** uma consulta prévia isolada não protege contra duas pessoas confirmando o mesmo horário ao mesmo tempo. O banco mantém a garantia final de consistência.

### Idempotência e recuperação após timeout

Operações de criação, cancelamento e reagendamento exigem `Idempotency-Key`, vinculada ao usuário, à operação e ao conteúdo da solicitação. Repetir uma chave com conteúdo diferente retorna conflito. Alterações bem-sucedidas persistem seu resultado junto à reserva e ao evento, na mesma transação.

O app guarda a tentativa incerta no SecureStore e recupera ou repete a solicitação com a mesma chave. No painel, a tentativa de alteração fica em memória; a página deve permanecer aberta para recuperá-la. Listas e detalhes são consultados novamente para exibir o estado atual.

**Motivo da escolha:** uma resposta perdida não significa que a operação falhou no servidor. Reutilizar a tentativa permite recuperar o resultado sem duplicar a ação. O custo é manter os registros idempotentes e tratar explicitamente o estado incerto nas interfaces.

### Reagendamento atômico e dados preservados

A reserva mantém nome, preço e duração do serviço confirmados. O reagendamento altera somente início e término, preservando também serviço e profissional. A busca e a validação do destino usam a duração contratada, mesmo quando o catálogo foi editado posteriormente.

Se o destino estiver ocupado ou qualquer etapa falhar, a transação mantém a reserva original. Cancelar muda o status para `CANCELLED`, libera a disponibilidade e preserva o registro. Repetir o cancelamento não cria novos eventos.

### Sessões e autorização

- Senhas com Argon2id; tokens opacos armazenados no banco como hashes SHA-256.
- Acesso com duração de 15 minutos e renovação com validade absoluta de 7 dias, rotação e revogação.
- App com acesso em memória e refresh no SecureStore; sem persistência de perfil privado no dispositivo.
- Painel com cookies HttpOnly, SameSite Strict e Secure em produção; escritas por cookie exigem Origin autorizado.
- Cadastro público exclusivamente `CLIENT`; gestor criado pelo seed local, sem promoção pública.
- Autorização por chamada: cliente consulta/altera somente reservas próprias e rotas de gestão aplicam `ManagerGuard`.
- Rate limiting com `@nestjs/throttler` e storage PostgreSQL, preservando os contadores entre reinícios.

**Motivo da escolha:** sessões persistidas permitem revogação imediata no servidor. O custo é consultar o banco nas chamadas autenticadas e coordenar a renovação nos clientes. O ciclo completo está em [docs/session.md](docs/session.md).

### Datas, dinheiro e atualização da agenda

Instantes são persistidos em UTC. Expediente, bloqueios e datas civis são interpretados no fuso IANA do estabelecimento, inicialmente `America/Sao_Paulo`. A API retorna `localDate` e `localTime`; os clientes não usam o fuso do aparelho como regra de negócio. Dinheiro é representado em centavos inteiros.

O painel atualiza a agenda por ação manual, ao ganhar foco e a cada 30 segundos enquanto visível. O polling atende à demonstração de uma unidade com menor complexidade operacional; a contrapartida é o intervalo entre atualizações.

## Regras de negócio

| Regra                                   | Comportamento implementado                                                                                |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Unidade                                 | Uma barbearia, com um serviço e um profissional por reserva                                               |
| Confirmação                             | Automática, com status inicial `CONFIRMED`                                                                |
| Pagamento                               | Presencial; o sistema informa o valor, sem processar pagamentos                                           |
| Início dos horários                     | Múltiplos de 15 minutos, contendo a duração integral do serviço                                           |
| Janela de disponibilidade               | De exatamente 60 minutos até exatamente 30 períodos de 24 horas após o relógio do servidor                |
| Cancelamento/reagendamento pelo cliente | Apenas reserva própria confirmada, até exatamente 2 horas antes do início                                 |
| Prazo vencido                           | A API rejeita a alteração e orienta contato com o estabelecimento                                         |
| Cancelamento/reagendamento pelo gestor  | Reserva confirmada, antes do início, com motivo obrigatório                                               |
| Destino do reagendamento                | Segue a janela de disponibilidade de 1h a 30 dias, inclusive para o gestor                                |
| Histórico                               | Responsável, motivo e início/fim anterior e novo; destino nulo no cancelamento                            |
| Mudança de expediente/bloqueios         | Rejeitada se invalidar uma reserva futura não cancelada                                                   |
| Desativação no catálogo                 | Preserva registros e vínculos; serviço/profissional inativo ou habilitação desativada impede nova seleção |

Na criação, alterações de nome, preço ou duração após a revisão exigem nova revisão. O reagendamento exige catálogo ativo e habilitação vigente; o painel sinaliza reservas com serviço/profissional desativado e oferece revisão, cancelamento antes do início ou encerramento após o início. Reative o cadastro para reagendar; não há troca automática de serviço/profissional.

## Execução local

### Pré-requisitos

- Node.js **24.17.0**, conforme [.nvmrc](.nvmrc).
- pnpm **11.8.0**.
- Docker Engine ou Docker Desktop com Compose v2 e suporte a `up --wait`.
- Para o app: Android Emulator ou aparelho com Expo Go compatível com **SDK 55**.

Nenhum serviço pago ou conta de nuvem é necessário para a execução local. A primeira instalação exige internet.

### 1. Preparar o ambiente

Na raiz do repositório:

```bash
nvm install
nvm use
npm install --global pnpm@11.8.0
pnpm install --frozen-lockfile
pnpm env:setup
pnpm db:up
pnpm db:validate
pnpm db:migrate
pnpm db:seed
```

`env:setup` copia os quatro exemplos de ambiente sem sobrescrever arquivos existentes. Em uma instalação anterior, compare seus `.env` com os exemplos versionados. As credenciais dos exemplos são públicas, fictícias e exclusivas de desenvolvimento local.

O Compose aguarda PostgreSQL e Mailpit saudáveis. O banco persiste em volume; `pnpm db:down` encerra a infraestrutura preservando os dados. As migrações são versionadas e aplicadas com `migrate deploy`; `db push` não faz parte da entrega. O cliente Prisma é gerado antes de dev, build e typecheck.

### 2. Iniciar as aplicações

Em três terminais, na raiz:

```bash
# Terminal 1
pnpm dev:api

# Terminal 2
pnpm dev:web

# Terminal 3
pnpm dev:mobile
```

`pnpm dev` inicia as três aplicações em conjunto. Terminais separados facilitam os controles interativos do Expo. Encerre os processos com `Ctrl+C`.

| Serviço                  | Endereço padrão                                                    |
| ------------------------ | ------------------------------------------------------------------ |
| Painel web               | [http://localhost:3000](http://localhost:3000)                     |
| Saúde do processo da API | [http://localhost:3001/health](http://localhost:3001/health)       |
| Swagger UI               | [http://localhost:3001/docs](http://localhost:3001/docs)           |
| OpenAPI JSON             | [http://localhost:3001/docs-json](http://localhost:3001/docs-json) |
| Caixa de e-mail local    | [http://localhost:8025](http://localhost:8025)                     |

A saúde HTTP indica que a API está em execução; a integração testa a conexão real ao banco. No terminal Expo, pressione `a` para abrir o emulador ou use o QR code em um aparelho compatível na mesma rede.

### 3. Acessar os dados demonstrativos

| Perfil       | Acesso                                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------- |
| Gestor local | E-mail `gestor@barbearia.test` · senha `Gestor-local-2026!`                                    |
| Dono local   | E-mail `dono@barbearia.test` · senha `Dono-local-2026!` (todas as unidades)                    |
| Clientes     | 8 contas fictícias com histórico (ex.: `joao.alves@example.com`) · senha `Cliente-local-2026!` |
| Novo cliente | Crie uma conta no app com nome, e-mail, telefone e senha de 12 a 128 caracteres                |

O painel aceita gestor e dono; o app, somente cliente. O seed local não redefine senhas, não promove contas existentes e é desabilitado em produção. O seed público separado exige modo somente leitura e banco dedicado; veja [demo](docs/demo.md). Se o e-mail demonstrativo já pertencer a um cliente, ele falha em vez de elevar o privilégio.

Em um banco novo, o seed cria a **Barbearia Aurora**, profissionais e os serviços:

| Serviço        | Preço    | Duração | Profissionais            |
| -------------- | -------- | ------- | ------------------------ |
| Corte clássico | R$ 45,00 | 30 min  | André Lima e Bruna Costa |
| Barba completa | R$ 35,00 | 20 min  | André Lima e Caio Santos |
| Corte e barba  | R$ 75,00 | 50 min  | André Lima e Bruna Costa |

O expediente inicial é de segunda a sábado, das 09:00 às 12:00 e das 13:00 às 18:00. Endereço e telefone são fictícios. O seed usa IDs fixos e preserva edições, desativações, habilitações e expedientes existentes.

### Roteiro de demonstração

1. Entre no painel com o gestor e consulte catálogo, equipe e expediente.
2. Cadastre um cliente no app, escolha serviço e profissional e consulte uma data disponível.
3. Revise preço, duração e horário, confirme e abra **Meus agendamentos**.
4. Consulte a mesma reserva na agenda do painel e confira os dados e o evento de criação.
5. Reagende para outro horário válido e veja o intervalo anterior e o novo no histórico do painel.
6. Cancele uma reserva dentro do prazo e consulte a disponibilidade para verificar a liberação.
7. Edite um preço ou desative um serviço no painel e atualize o catálogo do app para conferir a integração.
8. Execute a recuperação de senha pelo Mailpit, conforme o roteiro abaixo.

### Recuperação de senha com Mailpit

1. Abra **Esqueci minha senha** no app ou painel e informe o e-mail da conta.
2. Consulte a mensagem no Mailpit.
3. Abra o link web ou copie o código para **Já recebi o código** no app.
4. Defina uma nova senha e entre novamente.

O link/código dura 15 minutos, funciona uma vez e a troca revoga todas as sessões da conta. O token fica no fragmento do link web e a página o remove do histórico ao abrir. Em um build instalado, **Continuar no app** usa `barbearia://`; no Expo Go, pode ser necessário usar o código manualmente.

O SMTP é exercitado contra o Mailpit, que captura mensagens localmente e não entrega a caixas externas. Entrega de produção exige provedor SMTP, remetente autorizado, URLs HTTPS e TLS; ainda não foi validada.

## Configuração

| Arquivo de exemplo                                   | Variáveis                                                                                                                                                                               |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [infra/.env.example](infra/.env.example)             | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`, `MAILPIT_SMTP_PORT`, `MAILPIT_HTTP_PORT`                                                                          |
| [apps/api/.env.example](apps/api/.env.example)       | `HOST`, `PORT`, `WEB_ORIGIN`, `DATABASE_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`, `PASSWORD_RESET_URL`, `MAILPIT_TEST_URL`, `DEMO_MODE` |
| [apps/web/.env.example](apps/web/.env.example)       | `NEXT_PUBLIC_API_URL` e `API_INTERNAL_URL` opcional para renderização no servidor                                                                                                       |
| [apps/mobile/.env.example](apps/mobile/.env.example) | `EXPO_PUBLIC_API_URL`                                                                                                                                                                   |

A API carrega configuração com `ConfigModule`/`ConfigService` do Nest e valida o ambiente com Zod na inicialização, em grupos tipados `app`, `database` e `mail`. O ambiente externo prevalece sobre `.env`. Erros informam nomes de variáveis sem expor credenciais. Reinicie os processos após alterar a configuração.

`DEMO_MODE` aceita `true` ou `false` (padrão `false`). Quando ligado, exige banco `agendamento_demo` ou `agendamento_demo_*` e bloqueia todas as escritas HTTP, exceto login/refresh/logout. Use `pnpm demo:seed` somente nessa base dedicada; [contas e restauração](docs/demo.md). Templates de produção estão em `apps/{api,web,mobile}/.env.production.example`; `env:setup` não os aplica.

`NODE_ENV` aceita `development`, `test` ou `production`. `SMTP_SECURE` aceita `true` ou `false`; credenciais SMTP devem ser configuradas em conjunto. Produção exige URLs HTTPS e configuração explícita de host/remetente SMTP. `MAILPIT_TEST_URL` é usado somente pelos testes de integração.

Variáveis `NEXT_PUBLIC_*` e `EXPO_PUBLIC_*` entram nos bundles e nunca devem conter segredos. No painel, use o mesmo hostname para API e web, como `localhost`, para preservar o fluxo de cookies na renderização do Next. Não misture `localhost` com `127.0.0.1` na navegação. Para provedores em origens distintas, a configuração preparada usa `NEXT_PUBLIC_API_URL=/api` e `API_INTERNAL_URL` no build e runtime: o Next encaminha o navegador pela origem do painel. Veja [deploy e cookies](docs/deployment.md); o comportamento remoto ainda precisa ser verificado.

### Emulador, aparelho físico e portas

| Situação                              | Ajuste                                                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Android Emulator padrão               | `EXPO_PUBLIC_API_URL=http://10.0.2.2:3001`                                                                    |
| Aparelho físico                       | Use o IP do computador, por exemplo `http://192.168.1.20:3001`, na mesma rede, com acesso às portas 3001/8081 |
| PostgreSQL em outra porta             | Altere `POSTGRES_PORT` em `infra/.env` e a porta de `DATABASE_URL` na API                                     |
| Mailpit em outras portas              | Altere `MAILPIT_SMTP_PORT`/`MAILPIT_HTTP_PORT` e alinhe `SMTP_PORT`/`MAILPIT_TEST_URL` na API                 |
| Link de recuperação aberto no celular | Configure `PASSWORD_RESET_URL` com um endereço alcançável pelo dispositivo                                    |

As portas do Compose são publicadas no loopback do computador. Usuário, senha e nome do PostgreSQL são inicializados na criação do volume: editar `.env` não altera um banco já existente. O Argon2 usa dependência nativa; plataformas sem binário compatível podem exigir ferramentas de compilação.

## Testes e qualidade

```bash
# Lint, formatação/imports, tipos e testes unitários
pnpm check

# API compilada, HTTP, PostgreSQL e SMTP Mailpit reais
pnpm test:integration

# Build da API, painel e exportação Android
pnpm build
```

A integração requer a infraestrutura iniciada, ambientes configurados e migrações aplicadas. Os testes criam dados identificáveis próprios e removem seus registros ao terminar, sem redefinir o banco de desenvolvimento. As mensagens de teste permanecem no Mailpit para inspeção.

| Área                       | Cenários verificados                                                                                                    |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Autenticação e autorização | Cadastro sem promoção de papel, acesso do gestor, propriedade de reservas, DTOs estritos e proteção de Origin           |
| Sessões                    | Expiração, rotação, replay, logout, revogação após reset, troca de conta e descarte de respostas atrasadas              |
| Recuperação de senha       | SMTP local real, expiração e consumo único, inclusive sob concorrência                                                  |
| Catálogo e expediente      | Projeções públicas, desativação sem exclusão, habilitações e rejeição de configuração que invalida reservas             |
| Criação                    | Confirmações concorrentes, sobreposição parcial, conflito do cliente, snapshots e idempotência                          |
| Cancelamento               | Liberação do horário, propriedade, prazo e repetição sem novos eventos                                                  |
| Reagendamento              | Destino ocupado preservando original, disputa entre clientes e com criação, duração preservada e repetições simultâneas |
| Políticas de alteração     | Limite inclusivo de 2h, testes de ±1 ms, prazo do gestor e motivo obrigatório                                           |
| Recuperação mobile         | Preservação de chave/corpo após falha incerta e proteção contra limpeza por resposta atrasada                           |

As garantias de concorrência e transação são testadas com PostgreSQL real. Os testes do cliente mobile usam armazenamento em memória; isso verifica o comportamento TypeScript, mas não o armazenamento nativo do Android.

O [workflow de CI](.github/workflows/ci.yml) está configurado para pushes e pull requests: instala com lockfile congelado, prepara ambientes, sobe PostgreSQL/Mailpit, aplica migrações e seed, executa `check`, integração, comparação do OpenAPI e build, e guarda uma exportação Android explicitamente identificada como JS/assets, não APK. A configuração versionada não equivale a uma execução remota comprovada; consulte o histórico de Actions do repositório para resultados publicados.

## Comandos úteis

| Comando                                                   | Finalidade                                                                 |
| --------------------------------------------------------- | -------------------------------------------------------------------------- |
| `pnpm env:setup`                                          | Criar `.env` a partir dos exemplos, preservando arquivos existentes        |
| `pnpm dev`                                                | Iniciar API, painel e Metro                                                |
| `pnpm dev:api` / `pnpm dev:web` / `pnpm dev:mobile`       | Iniciar uma aplicação                                                      |
| `pnpm check`                                              | Verificar lint, tipos e testes unitários                                   |
| `pnpm lint` / `pnpm typecheck` / `pnpm test`              | Executar verificações separadamente, incluindo transportes do painel       |
| `pnpm lint:fix` / `pnpm format`                           | Aplicar correções seguras ou somente formatar                              |
| `pnpm test:integration`                                   | Compilar API em `dist-test` e executar a suíte de integração               |
| `pnpm build`                                              | Compilar os três projetos                                                  |
| `pnpm db:up` / `pnpm db:down`                             | Iniciar/parar infraestrutura sem excluir o volume                          |
| `pnpm db:validate` / `pnpm db:migrate` / `pnpm db:status` | Validar schema, aplicar e consultar migrações                              |
| `pnpm db:generate`                                        | Gerar cliente Prisma                                                       |
| `pnpm demo:seed`                                          | Preparar contas públicas limitadas em banco dedicado; exige DEMO_MODE=true |
| `pnpm db:seed`                                            | Preparar dados fictícios preservando os existentes                         |
| `pnpm docs:openapi`                                       | Gerar o contrato OpenAPI versionado                                        |

Após o build, `pnpm --filter @agendamento/api start` e `pnpm --filter @agendamento/web start` iniciam os servidores compilados. `pnpm test:integration` e `pnpm docs:openapi` compilam a API em `dist-test` (`build:isolated`), separado do `dist` usado por `pnpm dev`/`start`; podem rodar com o ambiente de desenvolvimento aberto. O `pnpm build` ainda substitui `dist`/`.next`: evite executá-lo junto de `start` da mesma aplicação.

## Documentação

- [Portfólio, roteiro de vídeo, currículo e evidências](docs/portfolio.md).
- [Demo pública limitada e restauração dos dados](docs/demo.md).
- [Produção, serviços/custos, migrações e build Android](docs/deployment.md).


| Referência                                                                                                                   | Conteúdo                                                            |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| [Arquitetura e decisões](docs/architecture.md)                                                                               | Escopo aprovado, responsabilidades, regras, alternativas e custos   |
| [Revisão integrada](docs/integrated-review.md)                                                                               | Fluxo executado, correções, testes e verificações visuais pendentes |
| [Prisma, locks e SQL](docs/database-concurrency.md)                                                                          | Explicação das transações, locks, constraints e rate limiting       |
| [Autenticação e sessões](docs/session.md)                                                                                    | Endpoints, expiração, rotação, cookies, CSRF e rate limiting        |
| [Contrato OpenAPI](docs/openapi.json)                                                                                        | Contrato HTTP gerado a partir de controllers e schemas              |
| [Guia Postman](postman/README.md)                                                                                            | Importação e execução dos cenários disponíveis na collection        |
| [Collection](postman/Barbearia.postman_collection.json) e [ambiente local](postman/Barbearia.local.postman_environment.json) | Requisições e variáveis para exploração da API                      |
| [Diretrizes de desenvolvimento](AGENTS.md)                                                                                   | Convenções e limites para manutenção do projeto                     |

O Swagger UI é somente consulta e fica disponível em desenvolvimento; `/docs` e `/docs-json` não são registrados em produção. A documentação de segurança não substitui guards e autorização reais. Use as aplicações ou Postman para executar os fluxos autenticados.

Para atualizar o contrato, execute `pnpm docs:openapi`. A geração usa os mesmos schemas Zod das entradas, requer o ambiente configurado e dispensa conexão ativa ao banco. A collection Postman cobre os cenários descritos em seu guia; o OpenAPI é a referência completa das rotas implementadas.

## Limites atuais e evolução

- Validação visual, acessibilidade e armazenamento nativo ainda precisam ser exercitados em emulador/aparelho Android.
- O build mobile exporta JavaScript e assets Android; não gera APK/AAB. Perfis EAS para APK/AAB estão preparados; geração, assinatura, instalação e suporte iOS permanecem pendentes.
- Não há implantação pública nem entrega de e-mail externo validada. A proposta de hospedagem, seus custos e procedimentos estão documentados; contas externas, SMTP de produção e publicação dependem do autor.
- Atendimento imediato sem a antecedência mínima e troca de serviço/profissional em reservas existentes permanecem fora da entrega atual.
- Pagamentos integrados, marketplace e notificações push não fazem parte do escopo atual. Múltiplas unidades estão implementadas: a API separa dados e acesso por unidade e exige `unitId` nas consultas de uma unidade, o painel tem seletor de unidade e a tela Unidades (dono) e o app pede a escolha da unidade quando a rede tem mais de uma ([decisões](docs/architecture.md#múltiplas-unidades-18112026)).

O projeto prioriza um fluxo completo e verificável de agendamento para uma unidade, com decisões e custos documentados para discussão técnica.


## Operação diária no painel

1. Abra **Agenda e operação do dia** e escolha data, profissional e status. Use os controles de página quando houver mais resultados.
2. Em **Novo agendamento manual**, selecione uma conta pela busca de clientes ou escolha **Cliente de balcão** e informe nome e telefone. O modo balcão não cria conta nem associa automaticamente um telefone existente.
3. Escolha serviço, profissional, data e horário; revise contato, duração e valor e confirme. A API aplica as mesmas regras e proteções do app, incluindo antecedência de 1h, limite de 30 dias e conflitos de profissional/cliente cadastrado.
4. A partir do início, abra o detalhe e confirme **Marcar como concluído** ou **Marcar não comparecimento**. Observação é opcional. O servidor impede encerrar uma reserva futura e rejeita alterações em estados finais.
5. Consulte o histórico para conferir responsável, instante, motivo e transição. Conclusão/falta preservam o intervalo ocupado; cancelamento libera o horário.
6. Ao desativar um serviço ou profissional, confira a contagem de reservas futuras no catálogo e a lista **Reservas futuras que exigem atenção**. Reservas não são excluídas ou canceladas automaticamente. Entre em contato, cancele com motivo antes do início, reative o cadastro para reagendar ou encerre após o início.

| Rota de gestão                                    | Contrato                                                                                                                           |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `POST /management/appointments`                   | Expectativas do serviço, profissional e início; `customer: { kind: "REGISTERED", clientId }` ou `{ kind: "WALK_IN", name, phone }` |
| `GET /management/appointments/clients?search=...` | Busca de contas CLIENT por nome/e-mail/telefone, com `page`/`pageSize`                                                             |
| `GET /management/appointments?date=AAAA-MM-DD`    | Filtros opcionais `professionalId`/`status` e paginação                                                                            |
| `POST /management/appointments/:id/finish`        | `{ status, reason?: string }`, com status COMPLETED ou NO_SHOW                                                                     |
| `GET /management/appointments/attention`          | Reservas futuras com serviço/profissional desativado, paginadas                                                                    |

As escritas exigem `ManagerGuard`, `Idempotency-Key` e Origin autorizado quando autenticadas por cookie. Páginas começam em 1; `pageSize` tem padrão 20 e máximo 100. Os endpoints retornam `total` e a página para navegação. Não há nova variável ou dependência. Aplique a migração com `pnpm db:migrate`; `pnpm test:integration` inclui os cenários operacionais com PostgreSQL real.

Tentativas incertas permanecem em memória por gestor e sobrevivem à revalidação da sessão enquanto a página está aberta. Recuperação repete chave e corpo. Recarregar/fechar a página perde a tentativa: consulte a agenda antes de criar outra reserva. A suíte de integração serializa arquivos que compartilham a configuração da unidade; requisições de disputa de horário continuam concorrentes dentro dos testes.


A [revisão integrada](docs/integrated-review.md) executa os clientes TypeScript do app e do painel contra PostgreSQL real e simula uma resposta perdida após commit. Ela não substitui testes de telas em navegador/aparelho. `pnpm test` inclui os testes dos transportes do painel; `pnpm check` continua agregando lint, tipos e testes. A agenda/atenção retornam resumos sem contatos completos/histórico; o detalhe autorizado mantém esses dados. A preparação pública acrescenta `DEMO_MODE`; consulte [demo](docs/demo.md) e [deploy](docs/deployment.md).

### Interface operacional do gestor

O painel inclui navegação por Agenda, Serviços, Profissionais, Expedientes e bloqueios, Configurações e Meu perfil (pelo nome do gestor). A Agenda alterna entre grade diária e lista; filtros e paginação usam a API. A busca por cliente na tabela se aplica à página carregada. Criação manual, detalhes, editores e confirmações preservam as operações existentes.

A interface usa Manrope e assets do Figma hospedados localmente, componentes shadcn/ui adaptados sobre Radix e Tailwind CSS v4. A instalação continua por `pnpm install --frozen-lockfile`, sem nova variável de ambiente. Os componentes ficam em `apps/web/components/ui`; tokens e configuração do Tailwind ficam em `apps/web/app/tailwind.css` e `apps/web/postcss.config.mjs`. Foto de profissional permanece indisponível porque a API não oferece upload; endereço é editado como campo completo. Veja a [cobertura do Figma, adaptações e validação visual](docs/web-figma.md).

O PostgreSQL local do agendamento usa a porta **5434** no host (`127.0.0.1:5434`), mantendo a porta 5432 dentro do contêiner, para evitar conflito com outros projetos. `POSTGRES_PORT` e a porta em `DATABASE_URL` devem coincidir. Após alterar esses arquivos, execute `pnpm db:up` e reinicie a API.
