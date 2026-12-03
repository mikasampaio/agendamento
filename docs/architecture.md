# Arquitetura e decisões

## Contexto

Fonte: [escopo no Notion](https://app.notion.com/p/4035713e6e4980d18bd7ca6542523e96). Arquitetura aprovada pelo autor em 24/10/2026, com início sem custo. Fundação, autenticação/autorização, catálogo, configuração de profissionais, disponibilidade, criação e consulta de agendamentos foram implementados. Cancelamento e reagendamento foram autorizados explicitamente em 25/10/2026 e incluídos nos três projetos. A operação diária do painel foi autorizada em 01/11/2026: criação manual para conta cadastrada ou balcão, encerramento, filtros e paginação.

O objetivo é demonstrar competências mobile/front-end em nível Pleno com um fluxo confiável e decisões defensáveis. Trata-se de barbearia fictícia, sem operação comercial ou métricas de uso reais.

## Decisões aprovadas de produto

- Rede com múltiplas unidades da mesma marca (desde 18/11/2026; antes, uma unidade), cliente no app e gestor no painel; profissionais sem conta própria.
- Um serviço e um profissional por reserva; confirmação automática; pagamento presencial, sem controle financeiro.
- Cliente: antecedência mínima de 1h, janela de 30 dias e cancelamento/reagendamento até 2h antes. Informar antes da confirmação quando a reserva já estiver fora do prazo de alteração.
- Atendimento imediato consta como evolução de produto; a criação manual desta entrega respeita a antecedência mínima de 1h, além de expediente, bloqueios e conflitos, conforme a solicitação de aplicar as mesmas regras do app.
- Reagendamento altera apenas data/hora, preservando serviço, profissional, preço e duração. Serviço/profissional desativado exige resolução pelo gestor.
- Mudança de preço/duração durante a revisão exige nova revisão antes da confirmação.
- Android primeiro; iOS e push ficam para evolução. Nenhum serviço pago nesta etapa.
- Conclusão/falta não deve disponibilizar o restante do intervalo previsto.

O restante dos fluxos, permissões, histórico e critérios de qualidade segue o escopo lido. A criação manual foi autorizada em 01/11/2026 com as mesmas regras de disponibilidade do app, incluindo antecedência de 60 minutos. Atendimento imediato e troca de serviço/profissional de reservas existentes continuam pendentes de autorização. Cancelamento e reagendamento receberam esse aceite em 25/10/2026.

## Organização

```mermaid
flowchart LR
  M[App Expo / React Native] -->|HTTP REST| A[API NestJS]
  W[Painel Next.js] -->|HTTP REST| A
  A --> D[(PostgreSQL)]
```

Monorepo pnpm com três aplicações de builds independentes. O backend único centralizará regras e autorização. Custo: três processos de aplicação e banco para executar/publicar. Benefício: regras consistentes para ambos os clientes e testes independentes das interfaces.

Não há microsserviços, filas, Redis ou orquestrador de monorepo. Pacotes compartilhados serão extraídos quando existir contrato concreto. Um tsconfig base e Biome na raiz atendem à configuração compartilhada, sem bibliotecas vazias. O Metro exclui API/painel de sua varredura para evitar corridas com a substituição de diretórios durante builds paralelos.

## Stack e custos

- **Node 24.17.0 / pnpm 11.8.0:** versões fixadas; árvore efetiva no lockfile.
- **Expo SDK 55 / React Native 0.83 / React 19.2:** conjunto do template oficial versionado, com Expo Router. Custo: exige Expo Go compatível com o SDK; atualizar SDK requer validação Android deliberada.
- **Next.js 16 / App Router:** painel com página inicial. Regras de negócio ficam na API, não em Route Handlers.
- **NestJS 11:** módulos por responsabilidade quando houver domínio. Nest CLI preserva metadados de decorators e injeção por construtor. Custo: mais convenções e compilação que uma API mínima.
- **PostgreSQL 17.7:** volume persistente e healthcheck. Versão explícita evita troca involuntária de major; patches devem ser atualizados e testados periodicamente.
- **Prisma 7:** datasource e mecanismo de migrações preparados. Modelos de usuário, sessão, recuperação e limite de tentativas; cliente gerado com adaptador PostgreSQL. `pg` também atende ao teste simples de conectividade.
- **Biome / TypeScript / node:test:** lint, tipos e testes de configuração/conexão. `tsx` executa apenas testes atuais sem injeção por construtor. Não há testes artificiais para telas estáticas.

TanStack Query já atende sessão e catálogo no mobile. Formulários usam componentes nativos e validação na API; novas bibliotecas de formulário só serão adicionadas com necessidade concreta. O contrato REST de autenticação está em [OpenAPI](openapi.json); um cliente compartilhado será extraído quando necessário. Interfaces não importam modelos Prisma.

## Banco e ambiente

Compose contém PostgreSQL e Mailpit, com portas vinculadas ao loopback. Exemplos contêm valores locais fictícios; `env:setup` não sobrescreve arquivos existentes. Migração de autenticação versionada e seed local de gestor idempotente. Mailpit foi acrescentado como caixa SMTP local para recuperação de senha.

`/health` verifica o processo da API. `pnpm test:integration` abre conexão e executa consulta PostgreSQL real. O healthcheck do Compose aguarda a inicialização; saúde HTTP não é garantia de persistência.

## Estratégia de confiabilidade

1. Usar intervalos com início incluso e fim exclusivo e restrições de exclusão por profissional e cliente cadastrado. Isso permite atendimentos consecutivos e impede sobreposição. Custo: SQL explícito nas migrações e suporte a `btree_gist` na hospedagem futura; Prisma sozinho não resolve a regra. [Referência PostgreSQL](https://www.postgresql.org/docs/17/rangetypes.html#RANGETYPES-CONSTRAINT).
2. Mudanças de expediente/bloqueios e confirmações obtêm o mesmo lock do profissional antes de validar/inserir, fechando a corrida entre confirmar e cadastrar folga. A confirmação também bloqueia o cliente para serializar reservas simultâneas da mesma conta. Custo: breve serialização por profissional e cliente.
3. Persistir idempotência por autor, operação, chave e conteúdo. Reserva, histórico e resultado da tentativa gravados juntos. Após timeout, consultar/repetir a mesma tentativa; chave reutilizada com conteúdo diferente é rejeitada.
4. Reagendamento em transação única: se destino falhar, preservar original. Transições de status e mudanças de catálogo também exigem validação transacional.
5. Autenticação implementada conforme escopo: renovação no armazenamento seguro mobile, cookie HttpOnly no painel e sessões revogáveis no servidor. Custo: expiração, renovação, logout e proteção CSRF nas operações web. Implementadas nesta etapa; detalhes e limites em [fluxo de sessão](session.md).
6. Dinheiro em centavos inteiros; instantes em UTC e expediente/políticas em America/Sao_Paulo. Agendamentos preservam fotografia de nome, preço e duração do serviço.

## Qualidade e entrega

CI instala com lockfile congelado, prepara ambientes fictícios, sobe banco, valida/aplica migrações, roda lint/tipos/testes e compila os três projetos. Testes sem banco e integração têm comandos distintos; banco ausente causa falha explícita na integração.

Testes unitários cobrem políticas/cálculo; integração PostgreSQL real cobre concorrência, autorização, idempotência e persistência atômica. Poucos fluxos ponta a ponta app/painel permanecem na evolução. Mocks ou SQLite não comprovam as garantias PostgreSQL.

Build mobile atual exporta JavaScript/assets Android; não gera APK/AAB. Não há publicação automática ou serviço pago contratado. Hospedagem gratuita, provedor de e-mail para recuperação e distribuição instalável permanecem para escolha posterior, verificando limites na ocasião.

## Sequência posterior

1. Contrato/modelo/autenticação e seed fictício reproduzível.
2. Catálogo, profissionais e disponibilidade.
3. Criação e consulta de reservas com concorrência e idempotência.
4. Cancelamento, reagendamento e gestão de atendimento.
5. Acessibilidade, publicação, build de demonstração e evidências para entrevista.

Registrar decisões futuras com problema, escolha, alternativa relevante, custo e teste comprobatório. Evitar ferramentas e funcionalidades adicionadas apenas para aumentar a complexidade.

## Compatibilidade de dependências

O workspace usa `nodeLinker: hoisted` para compatibilidade previsível do Metro e uma lista explícita `allowBuilds` para scripts nativos das dependências. Dois overrides resolvem incompatibilidades transitivas observadas: `@types/react-dom` fica na linha 19.2 coerente com React, e `schema-utils` em 4.3.3 mantém compatibilidade com o webpack usado pelo Nest CLI. Revisar/remover esses overrides quando as dependências de origem forem atualizadas.

## Atualização — autenticação/autorização (25/10/2026)

Implementados cadastro restrito a cliente, sessões opacas revogáveis (15 minutos / 7 dias), perfil, renovação/rotação, logout, reset de uso único, proteção por papel e tentativas persistidas. A escolha de sessão opaca evita JWT e permite revogação imediata com uma consulta por chamada. Argon2id pelo pacote `argon2` é uma opção documentada pelo Nest e compatível com a versão 11 do projeto; o custo é uma dependência nativa e 64 MiB por derivação, com migração dos hashes scrypt existentes durante login válido; Prisma Client, adaptador PostgreSQL, Zod, cookie-parser, nodemailer, SecureStore e TanStack Query têm consumidores concretos nesta etapa.

O painel verifica permissão no servidor e na API, sem perfil privado no HTML inicial; o app persiste somente refresh no SecureStore e descarta respostas de sessões antigas. Mailpit é ferramenta local de teste de SMTP, sem entrega externa. Não há integração de produção de e-mail validada.

Os detalhes, decisões de CSRF/cookies, limites, logout offline e testes estão em [session.md](session.md). Permanecem pendentes a validação em aparelho Android e a implantação pública com HTTPS, SMTP externo e topologia de cookies adequada.

## Ferramentas de qualidade — Biome

Por preferência do autor, Biome 2.6.3 substitui ESLint para lint, formatação e organização de imports nos três projetos. A CI continua usando `pnpm check`, que verifica também formato/imports sem escrever arquivos. O comando `pnpm lint:fix` aplica correções seguras e `pnpm format` apenas formata.

Arquivos gerados, builds, dependências e lockfile ficam fora da análise. Decorators de parâmetros são aceitos para NestJS; imports de classes da API são preservados em runtime para injeção de dependências. No mobile, `Link` do Expo Router é reconhecido como componente que renderiza texto; a regra de texto cru continua ativa nos demais componentes.

## Configuração — módulo oficial do Nest

`ConfigurationModule` registra `@nestjs/config` globalmente. A versão 4.0.4 está fixada por compatibilidade com NestJS 11 e a compilação CommonJS da API. O callback `validate` executa o schema Zod de ambiente uma vez e transforma o resultado em grupos tipados (`app`, `database`, `mail`). Consumidores recebem `ConfigService<Configuration, true>` por injeção e usam `getOrThrow` com inferência de tipos. Não há releitura/validação de ambiente no caminho de cada requisição, no construtor do banco ou no envio SMTP. `skipProcessEnv` evita fallback a valores de ambiente não validados durante o consumo.

O schema concentra obrigatoriedade, padrões, conversões, pares de credenciais e exigências de produção. A montagem dos grupos fica separada das regras de validação. A configuração é uma fotografia da inicialização: alteração de ambiente exige reiniciar. Erros expõem apenas nomes de variáveis. Custo: uma dependência oficial adicional; benefício: ciclo de vida e testes alinhados à injeção do Nest.

O seed não inicializa serviços HTTP/e-mail: valida o ambiente pelo mesmo schema e instancia Prisma diretamente, fechando o cliente ao terminar. `dotenv` permanece nas entradas das ferramentas independentes, não nos serviços da API.

## Cookies e OpenAPI no Nest

A configuração HTTP dos cookies foi extraída do controller para `SessionCookies`, mantendo `cookie-parser`, Express `Response.cookie`/`clearCookie` e `@Res({ passthrough: true })`, compatíveis com NestJS 11. Não foi necessário migrar o framework ou trocar o mecanismo de sessão.

`@nestjs/swagger` 11 documenta cookies de acesso/renovação e Bearer com decorators de segurança e DocumentBuilder. Isso descreve o contrato e não substitui os guards, autorização, verificação de Origin ou persistência das sessões. Entradas reutilizam Zod para documentação; modelos de resposta descrevem somente dados públicos. A exportação `docs/openapi.json` passa a ser gerada, evitando dois contratos mantidos manualmente.

A UI `/docs` é somente consulta e fica desabilitada em produção junto ao JSON HTTP. A restrição de Origin do painel não é ampliada para facilitar testes na UI. O custo é uma dependência de documentação e seus metadados; o benefício é um contrato ligado às rotas reais. O script opcional de telemetria transitivo `@scarf/scarf` permanece desabilitado.

Cada endpoint usa um decorator documental próprio composto com `applyDecorators`, conforme o mecanismo oficial do Nest. Tags e respostas comuns de um controller também ficam em um decorator composto de classe. Controllers mantêm rotas, guards, pipes e comportamento HTTP, mas não importam `@nestjs/swagger` nem repetem pilhas de documentação. Schemas Zod, modelos de resposta e composição permanecem em `http/*.openapi.ts` de cada domínio. O custo é nomear um helper por operação; o benefício é tornar o contrato explícito sem esconder autorização ou efeitos de runtime dentro de um decorator de Swagger.

## Rate limiting com o módulo do Nest

`@nestjs/throttler` substitui o serviço manual de contagem nos controllers. Guard, decorators e políticas nomeadas (`ip`/`email`) fazem a aplicação HTTP dos limites. Escopos explícitos mantêm o orçamento compartilhado entre login mobile/web e entre as duas rotas de renovação; a chave não depende do nome do handler.

O adaptador `ThrottlerStorage` usa PostgreSQL já disponível, porque o storage em memória perderia contadores ao reiniciar e não seria compartilhado entre instâncias. Um único upsert SQL decide contagem/bloqueio sob concorrência, usando o relógio do banco. `DatabaseModule` passa a exportar o mesmo cliente para autenticação e para a factory do Throttler. Não há Redis, nova tabela ou alteração de schema.

Custo: consulta ao banco por regra aplicada e um adaptador pequeno de persistência. Benefício: integração nativa com o ciclo de guards e preservação da consistência entre processos. Janelas começam na primeira tentativa e o excesso abre bloqueio temporário de duração igual ao TTL; isso substitui as antigas janelas alinhadas ao relógio. O comportamento e os testes estão em [session.md](session.md#limite-de-tentativas).

### Organização interna da autenticação

`auth.controller.ts` e `auth.module.ts` ficam na raiz de `apps/api/src/auth/`. O controller adapta HTTP e recebe DTOs validados; não coordena transações. `AuthService` cuida de cadastro, verificação de credenciais/login e edição de perfil. `SessionsService` cria, autentica, renova e revoga sessões, incluindo autorização do gestor. `PasswordRecoveryService` emite e consome recuperações de senha e coordena SMTP via `Mail`. Cada serviço usa Prisma diretamente: não há camada de repositórios que apenas repasse chamadas. O custo da divisão é navegar entre três serviços; o benefício é manter cada fluxo de segurança concentrado e com dependências explícitas.

`dto/` reúne classes de entrada (`RegisterDto`, `LoginDto`, `ForgotPasswordDto`, `ResetPasswordDto`, `RefreshSessionDto`, `UpdateProfileDto`) e os schemas Zod existentes. Cada classe declara seu schema estático. `AuthValidationPipe`, aplicado no controller, obtém a classe pelos metadados do Nest, valida e normaliza o corpo antes do handler e rejeita propriedades extras. A saída é um objeto validado, sem necessidade de instanciar a classe. As classes oferecem nomes e metadados de runtime; Zod continua sendo a autoridade das regras. Não foram adicionados `class-validator`/`class-transformer` nem uma segunda definição de validação. O Swagger deriva os corpos do mesmo schema informado pelo DTO. Imports dos DTOs devem existir em runtime, sem `import type` nos handlers. Essa integração funciona no Nest 11 já instalado, sem adotar APIs exclusivas de versões posteriores.

`http/` contém o pipe, cookies e documentação OpenAPI; `security/` contém hashing e primitivas de tokens. `auth.types.ts` define a sessão emitida e a projeção explícita do usuário público, impedindo que o hash entre nas respostas. `AuthModule` registra os controllers, serviços, guard e cookies e importa configuração, banco e throttler com storage PostgreSQL. Não exporta providers sem consumidor externo. `AppModule` compõe configuração e autenticação e mantém o health check. As transações, locks de usuário, rotação e revogação continuam nos serviços que executam esses fluxos; não houve mudança de schema ou da estratégia de sessão.

Referências: [autenticação no Nest](https://docs.nestjs.com/security/authentication) e [pipes de validação](https://docs.nestjs.com/pipes#schema-based-validation). Os exemplos são referências de organização; recursos adicionais do tutorial não fazem parte do escopo aprovado.

## Catálogo e configuração de profissionais

`CatalogModule` contém consultas públicas e gestão de catálogo, profissionais e unidade com DTOs Zod; o módulo importa a autorização existente, sem replicar login ou criar outro banco. `AuthModule` exporta `ManagerGuard` e `SessionsService` para consumidores concretos. O guard exige Origin nas escritas autenticadas por cookie, além da permissão atual de gestor consultada no servidor.

A unidade usa chave fixa 1 e restrição CHECK no PostgreSQL; a API não cria outras unidades. Contato é telefone nesta entrega e o fuso é validado via Intl. Serviços têm valor em centavos e duração inteira em minutos. As constraints do banco também impedem preço negativo e duração fora de 1–1440 minutos; comprimentos e esse teto são limites técnicos, não novas regras de negócio.

`Service` e `Professional` usam `active`; `ProfessionalService` tem chave composta e `enabled`. Desativação não remove registros nem vínculos. Retirar uma habilitação desabilita a linha; adicioná-la novamente reativa a mesma linha. FKs usam RESTRICT e não há endpoints DELETE. Edições simultâneas das habilitações obtêm lock do profissional antes de substituir o conjunto, na mesma transação. O custo é serializar brevemente edições daquele profissional; evita uma união acidental das escolhas de duas requisições. Não há log de auditoria/versionamento nesta etapa; reservas futuras persistirão a fotografia dos valores, conforme a decisão aprovada.

Consultas públicas usam projeções explícitas, omitem estado interno e só oferecem registros ativos. A validação de seleção exige serviço ativo, profissional ativo e habilitação vigente no filtro da API, sem confiar nos dados mantidos pela tela. Essa resposta representa a seleção naquele momento, sem guardar uma reserva ou garantir disponibilidade futura; a confirmação revalida a condição dentro da transação.

Rotas públicas de profissionais (17/11/2026), pedidas pelo layout do app (lista de profissionais e Profissional · Detalhe): `GET /catalog/professionals` devolve `id`, `name`, `bio` e `serviceIds`; `GET /catalog/professionals/:id` devolve os mesmos dados com `services` completos, incluindo as promoções vigentes. Só aparecem profissionais ativos com ao menos uma habilitação vigente para serviço ativo. Sem isso, a resposta é 404, igual à seleção. A alternativa sem API (consultar `services/:id/professionals` para cada serviço e cruzar no app) custaria N+1 requisições e levaria a regra de reservabilidade para o cliente. Foto, avaliação, galeria, especialidade e números do Figma não existem no domínio e não foram adicionados.

O app usa TanStack Query já instalado, sem persistir catálogo em disco. Faz novas consultas ao focar, retomar ou atualizar manualmente e descarta a seleção durante atualização; cada toque em profissional consulta a combinação atual no servidor. O painel usa a API com cookies e renovação existente. Dados de gestão ficam em memória e seu componente é desmontado ao ocultar/encerrar ou perder a validação da sessão; a verificação periódica em primeiro plano não desmonta formulários válidos. Sem polling do catálogo: atualizar é explícito e o formulário informa sucesso/erro.

O seed cria três profissionais e três serviços de durações diferentes com IDs fixos, preservando edições e desativações existentes. Habilitações iniciais só são inseridas ao criar o profissional; executar novamente não restaura vínculos removidos. A migração é aditiva, sem reset do banco. A suíte HTTP usa PostgreSQL real para demonstrar autorização, atualização das projeções públicas e preservação de linhas após desativação; só seus próprios fixtures são removidos na limpeza de testes.

## Expediente, bloqueios e slots

`AvailabilityModule` separa o cálculo temporal do catálogo. O endpoint público recebe `serviceId`, `professionalId` e uma data civil `YYYY-MM-DD`; revalida serviço, profissional e habilitação e usa a duração atual do serviço. O servidor lê o fuso da unidade e devolve instantes UTC junto de `localTime`, de modo que o celular não converta a regra para seu próprio fuso.

Expediente é uma coleção de intervalos em minutos desde meia-noite por dia da semana. Mais de um intervalo representa almoço. Bloqueios usam data civil, intervalo e motivo. DTO e serviço rejeitam datas/horários inválidos, dias duplicados e intervalos sobrepostos. A migração acrescenta constraints básicas de faixa no PostgreSQL; a validação relacional permanece no domínio porque envolve conjuntos enviados juntos.

Slots são gerados a cada 15 minutos, sempre contidos em um único intervalo de trabalho. Conflito usa intervalos semiabertos: `início < fimExistente && fim > inícioExistente`. Assim, fim igual ao próximo início é permitido. Reservas `CANCELLED` não ocupam; confirmado, concluído e falta continuam ocupando a duração prevista. A política inicial aceita início exatamente uma hora após o relógio do servidor e até exatamente 30 períodos de 24 horas. Esse limite por instante foi escolhido para ser objetivo; se o produto preferir “fim do 30º dia civil”, o contrato e testes deverão mudar juntos.

A escrita de configuração substitui expediente e bloqueios atomicamente. Primeiro bloqueia a linha do profissional, busca reservas futuras não canceladas e verifica se cada uma continua inteiramente no expediente e fora dos bloqueios propostos. Em conflito, retorna 409 com IDs e instantes e não persiste alteração.

Consultar disponibilidade não cria hold nem garantia. A confirmação usa o mesmo lock do profissional, revalida catálogo, configuração, bloqueios e conflitos e calcula término com a duração vigente. Nome, preço e duração são copiados para a reserva; campos enviados pelo app servem apenas para detectar mudança desde a revisão e nunca definem o valor autoritativo.

## Criação e consulta de agendamentos

`AppointmentsModule` expõe criação, recuperação de tentativa, próximos, histórico e detalhe do proprietário para o app; no painel, expõe agenda diária filtrável e detalhe protegido por `ManagerGuard`. O painel atualiza em foco, por ação explícita e a cada 30 segundos enquanto visível. Isso mantém a solução simples sem WebSocket; o custo é atraso máximo de polling e consultas periódicas pequenas.

A confirmação bloqueia primeiro o cliente e depois o profissional, sempre nessa ordem. Dentro da transação, valida a chave idempotente, reusa `AvailabilityService`, verifica conflito do cliente, cria a reserva `CONFIRMED`, o evento `CREATED` e o registro idempotente. A ordem fixa evita deadlocks entre confirmações e serializa duplo toque; o lock compartilhado do profissional mantém consistência com mudanças de expediente. A consulta prévia melhora a mensagem, mas as constraints de exclusão com `btree_gist` são a garantia final contra corrida por profissional e cliente. O custo é depender de uma extensão nativa do PostgreSQL e manter SQL de migração que o Prisma não expressa.

Idempotência é escopada por usuário, operação e chave. Um hash do corpo normalizado detecta reutilização para solicitação diferente. Se a resposta se perder, o app guarda chave e corpo da tentativa no SecureStore, consulta o resultado e, quando ele ainda não existe, repete exatamente a mesma operação. Sucesso e erros determinísticos limpam a tentativa; falha de rede a preserva. Isso evita duplicação sem guardar perfil ou token de acesso junto da tentativa.

Consultas do cliente sempre filtram por `clientId`; uma reserva alheia é indistinguível de uma inexistente. Próximos são confirmações com início futuro; histórico reúne início passado ou status não confirmado. Instantes persistem em UTC e as respostas incluem data/hora civil calculadas no fuso do estabelecimento, evitando interpretação pelo fuso do dispositivo.

O teste HTTP `appointments.test.mjs` usa a API compilada e PostgreSQL real. Ele dispara confirmações simultâneas, comprova as constraints, testa sobreposição parcial, conflito do mesmo cliente em profissionais diferentes, repetição/recuperação idempotente, rejeição de chave alterada, snapshots, evento e autorização por proprietário. Não há mock para garantias transacionais.


## Cancelamento e reagendamento (25/10/2026)

Autorização explícita do autor nesta etapa: cancelamento e reagendamento no app, painel e API. Cliente altera somente reservas próprias `CONFIRMED`, com início a pelo menos 120 minutos do relógio do servidor (igualdade aceita). Após esse limite a API retorna `409 CHANGE_DEADLINE_EXPIRED` e orienta contato com o estabelecimento. Gestor pode agir enquanto o início é estritamente futuro e deve informar motivo de 1–500 caracteres. Cancelamento preserva a reserva e o intervalo histórico com status `CANCELLED`; repeti-lo não registra outro evento, mesmo com nova chave.

Reagendamento altera apenas início/fim, preservando serviço, profissional, nome, valor e duração contratada. `AvailabilityService` recebe duração e exclusão da própria reserva como parâmetros internos: busca e validação de slots não recebem duração autoritativa do cliente. A seleção continua exigindo serviço/profissional ativos e habilitação vigente, expediente, bloqueios e a janela de destino de 60 minutos a 30 dias da criação. O gestor também segue essa janela de destino; a exceção do gestor refere-se ao prazo para alterar a reserva original. A etapa operacional de 01/11/2026 acrescenta avisos e revisão manual das reservas afetadas; não permite trocar serviço/profissional automaticamente.

As alterações usam DTOs Zod estritos, pipes, guards e respostas padrão do NestJS 11, seguindo [controllers](https://docs.nestjs.com/controllers) e o padrão existente de decorators documentais compostos. Não foram adicionadas dependências ou infraestrutura. O `ManagerGuard` disponibiliza o identificador autenticado ao handler e mantém a exigência de Origin em escritas por cookie; o corpo não aceita identidade ou status.

A transação bloqueia o autor (serializa chaves idempotentes), o cliente da reserva e o profissional, antes de reler a reserva e validar o prazo/estado. Para cliente, o autor já é o próprio cliente; para gestor há um lock adicional na sua linha. A ordem cliente→profissional permanece compatível com criação e configuração. O novo horário é validado antes do update, sem cancelar temporariamente a reserva. Conflito de cliente exclui a própria reserva; constraints PostgreSQL continuam sendo a proteção final contra sobreposição. Falha em validação, update, evento ou idempotência desfaz toda a transação.

Eventos `CANCELLED`/`RESCHEDULED` registram autor, motivo opcional para cliente/obrigatório para gestor, início/fim anterior e novo (destino nulo no cancelamento). Reagendar para o próprio horário não altera o registro nem cria evento. A migração remove a unicidade de reserva no registro idempotente, pois uma reserva admite várias operações. Autor/operação/chave continua único. Cada alteração bem-sucedida guarda o JSON de resultado atomicamente: a repetição com o mesmo corpo devolve essa fotografia mesmo após outra alteração ou vencimento do prazo; corpo diferente retorna `409 IDEMPOTENCY_KEY_REUSED`. Detalhes/listas devem ser recarregados para o estado atual. O custo é uma fotografia por operação; retenção permanece uma decisão operacional futura.

O mobile guarda somente chave, ID, ação e corpo da alteração incerta em SecureStore. Recuperação repete exatamente a mesma requisição, inclusive após reiniciar o app, sem criar nova chave. Sucesso/erro HTTP determinístico limpam a tentativa; rede/erro 5xx a preservam. Logout, expiração e troca de conta limpam essa tentativa, e respostas de sessão anterior continuam descartadas. A lista permite recuperar cancelamento/reagendamento pendente. O painel mantém a tentativa incerta em memória e pede manter a página aberta para recuperá-la; não há persistência de credenciais ou perfis em Web Storage.

O app oferece confirmação de cancelamento, busca por data civil, seleção, revisão com horário anterior/novo e resultado; listas recarregam em foco e detalhes após operação. O painel exige motivo, revisa o novo horário e exibe histórico no fuso do estabelecimento. Falhas de prazo e conflito mantêm as mensagens específicas da API. PostgreSQL real testa rollback, disputa simultânea, liberação, autorização, duração preservada após edição do catálogo, replay sem novos eventos, Origin e limites de ±1 ms em torno das duas horas. Testes mobile cobrem recuperação de chave/corpo e limpeza da tentativa.


## Operação diária do gestor (01/11/2026)

A solicitação explícita do autor amplia a entrega para criar manualmente reservas para uma conta CLIENT selecionada ou para uma pessoa de balcão, encerrar atendimentos e organizar a agenda por data, profissional e status. O critério é permitir operar o dia pelo painel, sem edição direta do banco. Não foram adicionadas dependências ou infraestrutura.

### Identidade do cliente e criação manual

`POST /management/appointments` usa `ManagerGuard`, Origin obrigatório para cookies, DTO estrito e `Idempotency-Key`. `customer` é uma união discriminada: `{ kind: REGISTERED, clientId }` ou `{ kind: WALK_IN, name, phone }`. O cliente cadastrado é escolhido por busca paginada de nome/e-mail/telefone; a API revalida o papel CLIENT sob lock. O modo balcão mantém `clientId = null` e armazena `walkInName`/`walkInPhone` na reserva. Não cria usuário, credenciais ou sessão e não procura contas por telefone. O mesmo contato em duas reservas não prova identidade; sem conta selecionada não existe lock ou constraint por cliente, mas a proteção por profissional permanece.

A criação manual chama o mesmo fluxo da criação do app: lock do autor, depois do cliente selecionado e do profissional; revalidação de serviço ativo, habilitação, expediente, bloqueios e conflitos; snapshot de nome/preço/duração; reserva CONFIRMED, evento CREATED e idempotência na mesma transação. Não há bypass de horário nem duração livre. A janela permanece de 60 minutos a 30 dias, em slots de 15 minutos. Atendimento imediato não foi inferido da expressão “balcão”.

O resultado manual é persistido como JSON na transação e recuperado pela repetição do mesmo POST. A chave é escopada ao gestor e à operação `MANUAL_CREATE_APPOINTMENT`, incluindo conta ou contato no hash normalizado. Nome/preço/duração enviados são expectativas de revisão, não valores autoritativos. O custo do reaproveitamento é um contexto de criação interno; o benefício é impedir divergência das garantias entre app e painel.

### Encerramento e estados finais

`POST /management/appointments/:id/finish` aceita somente `{ status: COMPLETED | NO_SHOW, reason? }`. O servidor verifica `CONFIRMED` e `agora >= startAt` após obter os mesmos locks das demais alterações. Não basta ocultar os botões. As transições permitidas são CONFIRMED→CANCELLED antes do início, CONFIRMED→COMPLETED/NO_SHOW a partir do início e reagendamento de CONFIRMED dentro das políticas existentes. CANCELLED, COMPLETED e NO_SHOW não admitem nova transição ou reagendamento; repetir cancelamento continua sem efeitos extras, e replay da mesma chave recupera o resultado persistido.

Estado, evento e resultado idempotente do encerramento são atômicos. Os novos eventos incluem responsável, instante de registro no banco, motivo opcional e estados anterior/novo; os intervalos anterior/novo permanecem iguais ao encerrar. As ações cancelamento/reagendamento também passam a registrar os estados, sem alterar eventos históricos. Conclusão/falta não diminuem nem liberam o intervalo original: as constraints continuam excluindo apenas CANCELLED. Requisições simultâneas de conclusão/falta aceitam uma única transição.

A resposta de gestão inclui `allowedActions`, calculadas pelo servidor, para orientar o painel; toda escrita revalida a permissão temporal/estado. Os limites são instantes UTC, sem depender de relógio ou timezone do navegador.

### Desativação e reservas futuras

Desativar profissional ou serviço não cancela nem altera reservas. As listagens de catálogo incluem `futureReservationCount` (CONFIRMED com início futuro), exibida junto aos registros e nos editores. Agenda/detalhes incluem `catalogWarnings`, e `GET /management/appointments/attention` oferece uma lista paginada de todas as reservas futuras com serviço ou profissional inativo, independente do dia selecionado. Alertas são calculados no momento da consulta, sem status adicional ou cópia de dados que ficaria desatualizada.

O gestor pode contatar a pessoa, cancelar antes do início com motivo, reativar o cadastro para reagendar ou encerrar após o início. A reserva mantém seus snapshots e continua visível para o cliente cadastrado. Reagendar ainda exige catálogo ativo e habilitação vigente; não existe troca automática de profissional/serviço. Habilitação retirada impede seleção e reagendamento, conforme a regra anterior; a lista de atenção desta etapa é específica para desativação de serviço/profissional.

Contagens são informativas: podem mudar entre consulta e escrita. `CatalogModule` importa `AvailabilityModule` para usar o mesmo relógio injetado nas contagens de reservas futuras, sem criar outro relógio de domínio. A alteração de catálogo não ganha cancelamento em cascata.

### Paginação, interfaces e verificações

Agenda, busca de clientes e atenção usam `page` (padrão 1) e `pageSize` (padrão 20, máximo 100). Agenda aceita data civil obrigatória, profissional e status opcionais; ordena por início/ID. Busca ordena por nome/ID e exige pelo menos dois caracteres, retornando apenas ID, nome, e-mail e telefone para seleção explícita. Atenção ordena por início/ID. Contagem e página usam a mesma transação RepeatableRead; o custo é uma consulta de contagem por página e paginação por offset, adequada ao porte atual. Catálogo continua pequeno, restrito à unidade; histórico de eventos pertence ao detalhe de uma reserva.

O painel mantém tentativas incertas em memória por gestor, inclusive durante a desmontagem temporária dos componentes por revalidação da sessão. A chave e o corpo são reutilizados, sem Web Storage. Fechar/recarregar a página perde essa memória; consultar a agenda é necessário antes de iniciar nova tentativa. O fluxo informa essa limitação, bloqueia ações concorrentes enquanto há tentativa incerta e fornece recuperação explícita. Campos de balcão, busca de clientes, revisão, confirmação, filtros e paginação têm rótulos e estados de carregamento/vazio/erro.

`management-operations.test.mjs` usa a aplicação compilada e PostgreSQL real: contato coincidente não vincula conta; criação manual disputa com criação do app; conflito do mesmo cliente em profissionais diferentes é rejeitado; prazo/estado/Origin/papel são revalidados; conclusão exatamente no início funciona; estados finais preservam intervalos e bloqueiam alterações; evento/idempotência não duplicam; filtros, páginas e avisos de desativação são consultáveis. Os arquivos de integração são executados em sequência porque testes de catálogo alteram temporariamente o fuso da única unidade. Cenários de concorrência continuam disparando requisições simultâneas dentro de cada teste.

Rotas e autorização continuam usando o padrão de [guards do NestJS 11](https://docs.nestjs.com/guards), DTOs Zod e decorators documentais compostos; nenhum mecanismo paralelo de autenticação foi adicionado. A migração acrescenta campos de balcão, consistência de vínculo/contato, eventos, estados históricos e índice de status/início/ID. Contatos legados sem conta e sem nome/telefone permanecem válidos para não reescrever dados anteriores; novos contatos são exigidos pelo DTO.


## Concentração dos locks e leitura do SQL

Após a revisão com o autor, mantivemos Prisma e concentramos as consultas `SELECT ... FOR UPDATE` no provider `DatabaseLocks`, exportado pelo `DatabaseModule`. O provider segue a injeção/registro padrão de [providers](https://docs.nestjs.com/providers) e [módulos do NestJS 11](https://docs.nestjs.com/modules). É uma extração das operações existentes, não uma camada de repositórios ou uma infraestrutura genérica de locks.

`lockUser`, `lockClient` e `lockProfessional` recebem a transação Prisma já aberta e retornam se a linha foi encontrada. `lockClient` conserva o filtro `role = CLIENT`; os demais conservam seus filtros por ID. Os serviços continuam decidindo mensagens de erro, autorização, ordem, leituras e efeitos. Transações e pontos de aquisição permanecem nos mesmos lugares, incluindo os locks usados por sessão/reset de senha, configuração e habilitações. O provider não abre transações, não cria registros e não implementa desbloqueio manual; PostgreSQL libera os locks no commit/rollback.

O custo é uma dependência injetada nos serviços consumidores. O benefício é manter o SQL parametrizado em três métodos e deixar a intenção visível nos fluxos, sem trocar de ORM ou alterar garantias. Não adotamos `Serializable` com retries: isso mudaria a estratégia de concorrência e exigiria avaliar custo e comportamento de repetição de cada transação. Também não adicionamos TypeORM para conviver com Prisma apenas por esses comandos.

Constraints de exclusão e demais SQLs de migração permanecem como estão. O upsert e a limpeza do rate limiting também permanecem com o relógio do banco; receberam comentários explicando as etapas, sem mudar a contagem. O [guia de Prisma, locks e SQL](database-concurrency.md) oferece o exemplo didático e registra como verificar as garantias com PostgreSQL real. A refatoração não muda schema, ambiente, contrato HTTP ou políticas.


## Revisão integrada e recuperação de falhas

O roteiro, as correções e os limites de validação estão em [integrated-review.md](integrated-review.md). O teste sequencial usa os clientes TypeScript reais do app/painel contra a API compilada e PostgreSQL real; não é um teste visual de React Native/Next. O relógio controlado e a resposta truncada são injeções de falha do teste, sem alterar a reserva diretamente para simular uma conclusão.

Transportes autenticados tratam um JSON de sucesso interrompido como resultado incerto e limitam a espera a 10 segundos, inclusive leitura do corpo. Criação mobile preserva a tentativa em rede/5xx, como já acontecia com alteração. Um envio em andamento por cliente evita duas chaves gravadas por duplo toque; captura da identidade antes do armazenamento evita enviar uma intenção antiga em outra conta. Logout/troca de conta limpam criação e alteração. Renovação de acesso mantém a mesma tela; revalidação definitivamente inválida continua removendo sessão e cache. Dados privados não são persistidos em rascunhos.

O painel mantém formulários montados e ocultos durante revalidação da mesma conta, em vez de destruí-los a cada foco. Falha/expiração definitiva e logout removem os dados da tela. Mudanças de catálogo e expediente emitem evento local para invalidar consumidores, sem WebSocket ou infraestrutura adicional. O app conserva profissional/data ao voltar, mas descarta slots consultados anteriormente para revalidar. Falhas de carga não são apresentadas como listas vazias nem permitem salvar expediente vazio por engano.

Listagens de agenda/atenção usam projeção de resumo desde a consulta Prisma: sem telefone, e-mail, telefone de balcão ou eventos. O detalhe e as escritas autorizadas continuam retornando os dados necessários ao gestor. Isso reduz tráfego e exposição incidental sem retirar permissões do fluxo. OpenAPI e tipos do painel distinguem resumo/detalhe. O runner tsx foi declarado como dependência de desenvolvimento do painel, na versão já instalada no workspace, para proteger transportes e invalidação em testes sem navegador. Não há nova dependência de produção.


## Preparação para avaliação pública (01/11/2026)

A execução local mantém o fluxo completo aprovado. A futura demo compartilhada será somente leitura: `DEMO_MODE=true` com `ConfigService` tipado e guard global `APP_GUARD`, conforme o [padrão NestJS](https://docs.nestjs.com/guards). Só consultas e POSTs exatos de login/refresh/logout passam; guards de sessão, papel, Origin e propriedade continuam obrigatórios. Cadastro, recuperação/troca de senha e perfil também são bloqueados para impedir alteração das contas compartilhadas. O custo é não permitir ao visitante confirmar reservas na demo pública; a avaliação completa ocorre localmente e no vídeo. Não há novo papel de domínio ou dependência.

A configuração exige nome de banco dedicado e o seed público preserva papéis/senhas existentes. Essa validação reduz enganos, mas não substitui isolamento de dados e credenciais. A restauração cria outra base, migra e semeia fixtures antes de trocar a conexão; não apaga a anterior. Ver [demo e restauração](demo.md).

O painel prepara um rewrite Next.js de `/api` para `API_INTERNAL_URL`, mantendo cookies de navegador na mesma origem sem relaxar SameSite/Origin. O custo é um salto adicional e dependência do proxy da hospedagem; TLS, cookies, SSR e rate limiting atrás de proxies exigem teste remoto. O app mantém acesso direto à API HTTPS. Não há publicação automática em CI nem segredos em bundles.

Proposta sujeita à decisão do autor: Vercel Hobby, Render Free, Neon Free e EAS Free. As cotas, partida a frio e bloqueio de SMTP limitam a demonstração; não constituem arquitetura validada para operação comercial. Conexão direta, `btree_gist`, backup prévio e uma execução de `migrate deploy` por release são condições de publicação. Planos pagos não foram contratados. [Serviços, custos e procedimento](deployment.md).

## Painel operacional a partir do Figma (01/11/2026)

O painel Next.js passa a usar a composição aprovada no arquivo Barber: sidebar, cabeçalho, Manrope local, tabelas, grade diária e drawers nativos. A navegação permanece interna à página protegida, preservando o padrão de acesso a dados existente. Componentes de web não são compartilhados com o mobile, nem importam Prisma. A primeira implementação usava controles próprios; a migração para shadcn/ui/Tailwind autorizada pelo autor está registrada abaixo.

O desenho não altera o contrato de negócio: endereço continua uma string, upload de foto permanece uma dependência não implementada, contatos não voltam à projeção resumida de reservas e os limites reais de duração/senha são preservados. A grade é apresentação da página da agenda e não calcula slots autorizados; cancelados permanecem consultáveis na lista. A confirmação continua usando os transportes, guards e idempotência existentes. O custo adicional de leitura é uma consulta de configuração por profissional para desenhar expediente e bloqueios, adequada ao catálogo pequeno de uma unidade.

A modalidade e o foco agora usam primitivas Radix via componentes locais shadcn/ui. Durante revalidação, o formulário permanece montado e oculto; o diálogo apresenta somente uma mensagem pública e a ação de verificar novamente a sessão. Os formulários de edição sinalizam rascunhos em memória para confirmar descarte, sem persistir perfis ou dados do formulário no navegador. Os detalhes de cobertura, adaptações responsivas, diferenças de contrato e verificações estão em [web-figma.md](web-figma.md).


## Componentes shadcn/ui e Tailwind no web (01/11/2026)

A adoção foi autorizada pelo autor após a implementação visual do Figma. A [instalação manual oficial](https://ui.shadcn.com/docs/installation/manual) mantém o código dos componentes no repositório, adaptado à marca e com a licença MIT. Foram integrados Button, Input, Textarea, Switch, Tabs, DropdownMenu, Sheet e AlertDialog. `components.json` e o alias `@/*` registram a organização padrão; os ícones continuam vindo dos assets do Figma, sem adicionar uma biblioteca de ícones paralela. A grade, os formulários de domínio, a autenticação e o acesso à API preservam suas responsabilidades.

Tailwind 4 usa o [plugin PostCSS oficial](https://tailwindcss.com/docs/installation/using-postcss). A composição existente permanece em CSS; os componentes usam utilitários e os mesmos tokens do Figma. Não é importado o Preflight, seguindo a [opção documentada](https://tailwindcss.com/docs/preflight), para preservar o reset, as medidas e os controles nativos existentes. As variantes de tema escuro são opt-in por classe; não foi acrescentado um segundo tema ao produto.

Custo: seis pacotes Radix e três utilitários de runtime (CVA, clsx e tailwind-merge), mais Tailwind/PostCSS no build. As versões e dependências transitivas estão no lockfile; não há infraestrutura paga. O benefício é usar o comportamento mantido de foco, Escape, navegação por setas, posicionamento de menus e estado dos switches. A manutenção das personalizações dos componentes locais continua pertencendo ao projeto.

Os portais pertencem à raiz do painel para herdar os tokens. `usePanelSurface` observa a área privada e oculta o conteúdo do Sheet/AlertDialog sincronicamente durante a revalidação. A camada permanece montada com texto público e retry, preservando também os estados internos e campos não controlados; fechar/desmontar a primitive nessa etapa destruiria o rascunho. Acesso negado e logout continuam removendo o componente pela identidade, sem dados privados no navegador. Switch mantém o input nativo de formulário fornecido pelo Radix, preservando `FormData`, o estado inicial e a marcação de alterações pendentes. A API continua sendo a autoridade de permissões e regras.

## Endereço estruturado e formulários do painel (07/11/2026)

Decisão do autor: o endereço da unidade passa a ter campos separados no banco (`postalCode`, `street`, `number`, `complement`, `neighborhood`, `city`, `state`) em vez de texto livre. A migração é aditiva; a coluna `address` permanece como texto formatado, derivado pela API a cada edição (`Rua, número, complemento — Bairro, Cidade/UF — CEP 00000-000`). Assim a projeção pública e o app mobile continuam recebendo apenas `name`, `address`, `phone` e `timezone`, sem mudança de contrato. A gestão recebe também os campos estruturados.

Registros existentes não são reinterpretados: separar texto livre em partes seria adivinhação. Os campos estruturados ficam nulos até a próxima edição, e o painel exibe o endereço legado com orientação para informar o CEP. Uma CHECK no PostgreSQL exige todos os campos obrigatórios nulos ou todos preenchidos e válidos (CEP com 8 dígitos, UF com 2 letras maiúsculas). A condição usa `IS NOT NULL` explícito, porque em CHECK uma comparação com NULL resulta NULL e seria aceita; o teste HTTP comprova a rejeição de um registro parcial. A API valida UF contra as 27 siglas, CEP como 8 dígitos e o fuso via Intl.

O CEP é consultado no ViaCEP diretamente pelo navegador (serviço público e gratuito, sem chave ou conta). A consulta só preenche o formulário; todos os campos continuam editáveis e a API valida o conteúdo ao salvar. Falhas de rede ou CEP inexistente mantêm o preenchimento manual. Custo: dependência de um serviço externo sem SLA para conveniência, não para regra; a API não chama o ViaCEP e não há proxy.

O fuso é escolhido em lista com os fusos IANA do Brasil e o deslocamento atual. A API continua aceitando qualquer fuso IANA válido; um valor salvo fora da lista é preservado como opção.

O fuso fica na tela de expedientes, onde é interpretado, e tem rota própria (`PATCH /management/catalog/establishment/timezone`). O corpo de dados/endereço da unidade deixou de aceitá-lo, para que trocar o fuso não dependa de um endereço estruturado válido. A unidade nasce no seed; essas rotas só alteram a linha existente e respondem 404 se ela não existir. Pendência registrada: alterar o fuso não verifica reservas futuras contra o expediente no novo fuso (comportamento anterior mantido); se isso for desejado, deve seguir a regra de 409 das demais configurações.

Os formulários de perfil e configurações usam React Hook Form com resolver Zod (mesma versão do Zod da API). Os schemas do painel replicam as regras para feedback imediato; a API permanece a autoridade. `FormField` centraliza rótulo, indicador de obrigatório, ajuda e erro com `aria-describedby`/`aria-invalid`; `TextField`, `SelectField` e `PostalCodeField` o reutilizam. Configurações deixaram de depender do estado compartilhado de `CatalogManager` e salvam por conta própria, invalidando o cache do catálogo.

### Expedientes no painel

O expediente semanal usa React Hook Form com `useFieldArray` por dia; a validação de término posterior ao início e sobreposição fica em `lib/schedule.ts` (testada) e roda a cada alteração. Horários são escolhidos em passos de 15 minutos (00:00–24:00); um valor salvo fora da grade é preservado. Copiar horários de um dia substitui os intervalos dos dias escolhidos apenas no formulário, até salvar. Expediente e bloqueios continuam salvos juntos pelo `PUT` existente: cada aba envia sua parte editada e a outra parte como está no servidor. A troca de profissional e de aba fica bloqueada enquanto houver alterações não salvas.

## Promoções por serviço (08/11/2026)

Decisões do autor: promoções são por serviço, com desconto percentual (1–100%) ou em valor fixo (centavos), período por datas civis inclusivas e aplicadas pela **data do atendimento** no fuso da unidade. Reagendar mantém o preço confirmado. O app exibe o preço original riscado e o promocional.

`ServicePromotion` guarda tipo, valor e período. CHECKs validam valor e período, e uma `EXCLUDE USING gist` com `daterange(..., '[]')` impede duas promoções do mesmo serviço no mesmo dia; a criação também obtém lock da linha do serviço e responde 409 `PROMOTION_OVERLAP` antes de depender do erro do banco. Não é permitido criar promoção já encerrada. A remoção é física (`DELETE`), diferente de serviços/profissionais: a reserva guarda `priceCents` (valor cobrado) e `discountCents` (desconto), então apagar a promoção não altera o histórico do que foi confirmado.

A regra de preço é única (`applyPromotion`): percentual arredonda o desconto ao centavo mais próximo; valor fixo é limitado ao preço, que nunca fica negativo. A API calcula o preço em dois pontos com a mesma função: `GET /availability/slots` devolve `pricing` da data consultada (nulo quando a consulta é de reagendamento) e a confirmação recalcula dentro da transação. `expectedPriceCents` passa a ser o preço da data; divergência (promoção criada/removida durante a revisão) retorna 409 `SERVICE_CHANGED`. O catálogo público e o de gestão listam promoções ainda não encerradas. Painel e app reproduzem a regra apenas para exibição; a API continua sendo a autoridade do valor.

No painel, o modal do serviço separa "Dados do serviço" (salvos com o formulário) de "Promoções" (cada inclusão/remoção é salva na hora), com abas montadas para não perder rascunhos. Custo: mais uma consulta por cálculo de preço e um campo novo nas respostas de reserva (`discountCents`, `listPriceCents`), compatível com clientes que ignoram campos extras.

### Encaixes do gestor (08/11/2026)

Decisão do autor: o cliente no app continua restrito aos horários do expediente; o **gestor**, na criação manual, pode registrar atendimentos fora do expediente (hora extra ou exceção em dia de folga). A confirmação manual valida com `ignoreSchedule`: ignora apenas o expediente semanal e mantém bloqueios, conflitos (incluindo as constraints de exclusão), múltiplos de 15 minutos e a janela de 60 minutos a 30 dias. Reagendamento continua seguindo o expediente.

`GET /management/availability/slots` (ManagerGuard) lista o dia inteiro em passos de 15 minutos e classifica cada início como `SCHEDULE` (expediente do dia), `USUAL` (dia de folga, dentro do horário habitual — do início mais cedo ao fim mais tarde do expediente semanal) ou `EXTRA` (encaixe). O painel agrupa as opções nessa ordem; a rota pública de horários não muda. Testes cobrem a classificação, a recusa do app na folga, o encaixe manual e o respeito a bloqueios e conflitos.

### Ajuste de duração pela agenda (08/11/2026)

Decisão do autor: o gestor pode estender ou reduzir uma reserva **confirmada** arrastando a borda inferior do card na grade (ou com as setas, pela alça acessível). Passos de 15 minutos na grade, duração mínima de 15 minutos, sem atravessar a meia-noite local. O início e o preço confirmados não mudam; ao soltar, o painel mostra a prévia e pede confirmação (sem motivo).

`POST /management/appointments/{id}/duration` (ManagerGuard, `Idempotency-Key`) segue o padrão das demais alterações: lock do autor, do cliente e do profissional, replay idempotente, evento `DURATION_CHANGED` com término anterior/novo. Como os encaixes, ignora o expediente semanal (hora extra), mas recusa bloqueios e conflitos com outras reservas do profissional ou do cliente; a constraint de exclusão continua como garantia final. Concluídos, cancelados e não comparecimentos não aceitam ajuste.

## Múltiplas unidades (18/11/2026)

Autorização do autor: evoluir de uma unidade para uma rede de barbearias da mesma marca. Não é marketplace: não há descoberta por proximidade nem barbearias de terceiros, e as telas "Futuro · Marketplace" do Figma continuam fora. A implementação será feita por fases; até a migração, o código mantém a unidade de chave fixa 1.

### Decisões aprovadas

| #   | Decisão                         | Escolha                                                | Alternativa descartada e motivo                                                                                |
| --- | ------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| D1  | Escopo do serviço               | Por unidade: nome, preço, duração e promoções próprios | Catálogo da rede com preço por unidade: exige combinar preço base e preço da unidade, sem ganho no porte atual |
| D2  | Profissional em várias unidades | Não: cada profissional pertence a uma unidade          | Atender em várias: expedientes por unidade não sobrepostos e conflito entre unidades                           |
| D3  | Políticas (1h, 30 dias, 2h)     | Iguais para toda a rede                                | Por unidade: mais configuração, testes e textos sem demanda real                                               |
| D4  | Papéis no painel                | OWNER (rede) e MANAGER atribuído a unidades            | Gestor único com acesso total: não demonstra autorização por recurso                                           |
| D5  | Conta do cliente                | Única na rede                                          | Por unidade: atrito sem ganho                                                                                  |
| D6  | Busca de clientes pelo gestor   | Rede inteira, só ID, nome, e-mail e telefone           | Só clientes com histórico na unidade: impede atender cliente novo no balcão                                    |
| D7  | Fuso                            | Por unidade, validado pelo Intl (IANA)                 | —                                                                                                              |

### Regras de negócio

**Unidade.** Nome, endereço estruturado, telefone, fuso e `active`. Só OWNER cria, desativa e atribui gestores; o gestor da unidade continua editando nome, endereço, telefone e fuso dela (ajuste de 18/11/2026, para não retirar do gestor a tela de configurações que ele já usa). Desativar não exclui: a unidade some das consultas públicas, novas reservas (app e manuais) são rejeitadas e as reservas futuras são preservadas e sinalizadas na lista de atenção, sem cancelamento automático. Trocar o fuso passa a seguir a regra das demais configurações: 409 se alguma reserva futura não cancelada sair do expediente (resolve a pendência registrada em 07/11/2026).

**Catálogo e profissionais.** Serviço, profissional e habilitação pertencem à mesma unidade; a API rejeita vínculo entre unidades. Mudar um profissional de unidade só é aceito sem reservas futuras não canceladas (409); as habilitações antigas ficam com `enabled = false`, sem exclusão. Promoções continuam por serviço e valem pela data do atendimento no fuso da unidade.

**Cliente.** Escolhe a unidade antes de ver serviços e profissionais; trocar de unidade limpa a seleção em andamento. A confirmação revalida unidade, serviço, profissional e habilitação ativos e da mesma unidade. A constraint de exclusão por cliente continua global: duas reservas sobrepostas são rejeitadas mesmo em unidades diferentes. Cancelamento e reagendamento seguem a política da rede; reagendar não troca de unidade. "Agendar novamente" pré-seleciona unidade, serviço e profissional e avisa se algum estiver inativo. A unidade escolhida fica em memória durante a sessão; sugerir a unidade pela última reserva é pendência.

**Gestor (MANAGER).** Só acessa as unidades atribuídas: agenda, atenção, catálogo, profissionais, expediente, bloqueios, promoções, criação manual, encerramento, cancelamento, reagendamento e ajuste de duração. Rotas de gestão recebem a unidade e validam o acesso por chamada, além do `ManagerGuard`; acesso a unidade não atribuída responde 403. Contatos de balcão continuam pertencendo à reserva, sem vínculo automático com contas.

**Dono (OWNER).** Gerencia unidades e atribuições de gestores e acessa todas as unidades, com autoria registrada nas ações. Contas OWNER/MANAGER vêm do seed ou de atribuição pelo OWNER; o cadastro público continua exclusivamente CLIENT.

**Reserva.** Guarda `unitId`, derivado do profissional e validado na transação, e a fotografia do nome e endereço da unidade na confirmação, como já ocorre com serviço e preço. Instantes continuam em UTC; `localDate`/`localTime` usam o fuso da unidade. Locks de cliente e profissional não mudam; troca de fuso obtém o lock da unidade. A chave idempotente continua pertencendo ao cliente e à operação: mesma chave com outra unidade é conteúdo diferente (409).

### Modelo e migração planejados

`Establishment` passa a representar a unidade, com ID próprio e `active`; a restrição CHECK da chave 1 é removida. `Service`, `Professional` e `Reservation` recebem `unitId`, preenchido na migração com a unidade existente. Uma tabela de atribuição liga gestores a unidades e o enum de papéis ganha OWNER. Tudo em migração versionada e aditiva, sem reset. Rotas públicas passam a receber a unidade e uma rota pública lista as unidades ativas.

### Custos e riscos

A mudança atravessa banco, todas as rotas, autorização e os dois clientes. O principal risco é vazamento entre unidades; por isso o acesso é validado no servidor em cada chamada e coberto por testes com PostgreSQL real (gestor de A não acessa B; reserva sobreposta do mesmo cliente em unidades diferentes; desativação preservando reservas futuras; troca de unidade e de fuso com 409; fusos distintos por unidade). Ganho colateral: os testes de integração deixam de depender do fuso da única unidade e podem criar suas próprias unidades.

### Etapa 1 implementada na API (18/11/2026)

- **Banco:** migração `20261118120000_multiple_units`, aditiva. Remove a restrição da chave 1, dá ID sequencial e `active` à unidade, adiciona `unitId` a serviços, profissionais e reservas (preenchido com a unidade existente), grava `unitName`/`unitAddress` nas reservas, cria `ManagerUnit` e o papel OWNER. Gestores existentes recebem acesso às unidades existentes, para não perderem o acesso que já tinham.
- **Autorização:** `UnitAccess` (módulo `units`) consulta o papel e as atribuições a cada chamada. Listagens recebem `unitId`; rotas por recurso (serviço, profissional, expediente, reserva) derivam a unidade do registro e validam o acesso. O login web passa a aceitar OWNER.
- **Consistência:** a habilitação reservável exige serviço, profissional e unidade ativos e serviço e profissional da mesma unidade, na consulta e na confirmação; gravar habilitações só aceita serviços da unidade do profissional. O fuso de slots, confirmação, promoções e respostas vem da unidade do profissional ou da reserva.
- **Transição:** `unitId` é opcional nas rotas públicas e de gestão enquanto app e painel não enviam a unidade. Sem ele, a API usa a única unidade possível (ativa no público; acessível na gestão) e responde 400 se houver mais de uma. Encerrada na etapa 3 (ver abaixo).
- **Contrato:** novas `GET /catalog/units` e `?unitId=` documentado; reservas retornam `unit` (fotografia); respostas de gestão de serviço/profissional/unidade incluem `unitId`, `id` e `active`. O painel deixou de reenviar `unitId` no corpo ao ativar/desativar (os DTOs continuam estritos).
- **Testes:** `test/units.test.mjs` (PostgreSQL real) cobre unidade obrigatória com duas ativas, isolamento entre gestores, acesso do dono, vínculo entre unidades recusado, fotografia e fuso da unidade na reserva, conflito do cliente entre unidades e unidade inativa preservando reservas.

### Etapa 1b implementada na API (18/11/2026)

- **Rotas da rede (`/management/units`, módulo `units`):** `GET` lista as unidades acessíveis (todas para OWNER, atribuídas para MANAGER), para o futuro seletor do painel. `POST` cria unidade com endereço estruturado e fuso; `PATCH /:id/active` ativa/desativa; `GET /:id/managers`, `PUT` e `DELETE /:id/managers/:userId` gerenciam atribuições. Escritas e a lista de gestores são exclusivas do OWNER (403). Só contas MANAGER existentes podem ser atribuídas (400 para cliente): não há promoção nem criação de conta.
- **Transferência:** `PATCH /management/catalog/professionals/:id/unit` exige acesso às duas unidades e nenhuma reserva não cancelada em andamento ou futura (`409 PROFESSIONAL_HAS_FUTURE_RESERVATIONS`); desabilita as habilitações antigas sem excluí-las. Expediente e bloqueios acompanham o profissional.
- **Troca de fuso:** bloqueia a unidade e todos os seus profissionais (ordem por ID) e rejeita com `409 TIMEZONE_CONFLICT`, listando as reservas, se alguma reserva futura não cancelada sair do expediente ou cair em bloqueio no novo fuso. Usa a mesma verificação da edição de expediente; por isso, como lá, reservas manuais de encaixe fora do expediente também bloqueiam a troca. Confirmações bloqueiam o profissional antes de ler o fuso, então não há leitura de fuso desatualizado.
- **Seed e painel:** o seed local cria `dono@barbearia.test` (OWNER, sem promover conta existente). O seed público não ganhou dono. O histórico de reservas no painel identifica ações do dono.
- **Testes:** `test/units.test.mjs` passou a cobrir também o 409 de fuso, criação/atribuição/desativação pelo dono com 403 para gestor e a transferência com 409 e 403.

### Etapa 2 implementada no painel (18/11/2026)

- **Unidade em uso:** `UnitProvider` (`lib/unit-context.tsx`) carrega `GET /management/units` e guarda a unidade escolhida só em memória; ao recarregar, volta para a primeira unidade ativa. Hooks de catálogo, política, agenda e atenção enviam `unitId` e o usam na chave do TanStack Query, então trocar de unidade consulta os dados dela; invalidações usam o prefixo da chave e alcançam todas as unidades.
- **Seletor:** no topo do painel, com o nome da unidade quando só há uma. Trocar de unidade passa pela mesma confirmação de descarte que a navegação e remonta o conteúdo, descartando filtros e diálogos da unidade anterior. Unidade inativa continua operável no painel, com aviso; por isso a política aceita `unitId` de unidade inativa.
- **Dono:** item "Unidades" no menu (só OWNER) para criar unidade (mesmos campos de Configurações, extraídos para `unit-fields.tsx`, mais o fuso), desativar/reativar com confirmação e conceder/remover acesso de gestores. `GET /management/managers` (só OWNER) lista as contas MANAGER para essa escolha; contas continuam sendo criadas fora do painel.
- **Profissionais:** ação "Mudar de unidade" quando há mais de uma unidade acessível; o 409 da API aparece no diálogo.
- **Sem unidade:** gestor sem atribuição vê o aviso para pedir acesso ao dono; o dono sem unidades vê o aviso e ainda acessa Unidades.
- **Verificação:** typecheck, lint dos arquivos alterados, testes e build do painel, além da suíte de integração da API. A navegação real no navegador não foi executada nesta sessão.

### Etapa 3 implementada no app e unidade obrigatória (18/11/2026)

- **Escolha da unidade no app:** `UnitProvider` (`src/units.tsx`) lista `GET /catalog/units`. Com uma só unidade ativa, ela é usada sem perguntar; com várias, a tela `/units` pede a escolha antes do catálogo. A Home mostra a unidade e "Trocar" quando há mais de uma. Catálogo, profissionais e política vão com `?unitId=`, e a unidade faz parte da chave do cache.
- **Escolha salva no aparelho:** só o ID da unidade, no SecureStore. É dado público, não identifica o cliente nem a conta, então não fere a regra de não guardar perfis privados. Se a unidade salva for desativada, o app volta a pedir a escolha.
- **Telas abertas por link:** `UnitGate` cobre Home, profissionais, Profissional · Detalhe e Serviço · Detalhe. Sem unidade escolhida, leva à lista de unidades.
- **Reservas:** a revisão mostra a unidade escolhida; lista, card e detalhe mostram a unidade gravada na reserva (`unit`).
- **`unitId` obrigatório:** saiu o atalho de transição. Listagens públicas e de gestão, dados e fuso da unidade, criação de serviço/profissional, agenda e atenção respondem 400 sem `unitId`, mesmo com uma só unidade. Rotas por ID continuam derivando a unidade do registro. A coleção Postman usa `unitId=1`, a unidade do seed.
- **Limite conhecido:** Serviço · Detalhe e Profissional · Detalhe usam a política da unidade escolhida. Um link para serviço de outra unidade mostraria "hoje" no fuso da escolhida; os horários continuam vindo da API no fuso do profissional.

### App cliente: Serviço · Detalhe e Reserva confirmada (F4, 18/11/2026)

- **Confirmação na barra inferior:** Serviço · Detalhe concentra profissional, data, horário e "Confirmar agendamento", como no Figma; a tela intermediária de revisão saiu do fluxo. A lógica de idempotência e de tentativa incerta foi para `src/booking.ts`, sem mudar a regra: sem resposta, a tentativa só pode ser recuperada com a mesma chave.
- **Seletor de profissional (decisão b):** fileira de chips, ausente no Figma. Com um só profissional, ele já vem escolhido; vindo do perfil, chega preenchido.
- **Datas e horários:** a fileira cobre de `today` a `maximumDate` da política da API. Os horários vêm de `GET /availability/slots`, consultados ao mudar profissional ou data. O preço da barra é o calculado pela API para a data (promoção incluída) e vai como `expectedPriceCents`. O horário final soma a duração ao `localTime` da API, sem usar o fuso do aparelho.
- **Contato:** os botões ligam para o telefone da unidade e abrem o endereço no mapa.
- **Reserva confirmada:** `app/appointments/confirmed.tsx` carrega a reserva gravada e mostra data, horário e a fotografia da unidade. A nota "até 2 horas antes" segue o Figma e o prazo que a API aplica (`CHANGE_DEADLINE_EXPIRED`).
- **Fora do domínio:** foto do serviço e nota ("4,9") não existem na API e não foram adicionadas.

### App cliente: Minhas reservas e Onboarding (F5, 19/11/2026)

- **Minhas reservas (39:576):** segmentos Próximas/Histórico. A próxima reserva aparece em destaque (fundo verde, horário grande, Avatar Flor) com "Ver detalhes" e "Reagendar"; as demais usam o Card Reserva com "Ver detalhes" e "Cancelar"; o histórico mostra o status e "Agendar novamente", que abre o serviço com o profissional preenchido.
- **Cancelar e Reagendar:** levam ao detalhe da reserva já no modo escolhido (`action=cancel|reschedule`). O botão aparece em toda reserva confirmada futura; o prazo de 2 horas continua só na API, que responde com a mensagem do prazo. O app não reproduz a regra.
- **Troca de conta:** a lista anterior é escondida a cada recarga, para não exibir reservas de outra conta enquanto a nova carrega. Tentativas incertas (criação ou alteração) aparecem no topo com o botão de recuperação.
- **Onboarding (13:3, 51:2, 51:15):** três textos com gesto lateral sobre a mesma foto. Só aparece para quem não entrou e ainda não viu; "Começar" vai ao catálogo e "Já tenho conta" ao login. O aparelho guarda apenas que a apresentação foi vista (SecureStore, sem dado do cliente).
- **Limite conhecido:** a foto do Onboarding veio do Figma (PNG de 1,5 MB). Antes de publicar, confirmar a licença da imagem e considerar converter para JPEG/WebP.


### App cliente: Login e Criar conta (F6, 19/11/2026)

- **Layout (13:25, 13:70):** `AuthLayout` reúne rolagem com teclado e o rodapé que troca entre as duas telas. O `Field` passou a seguir o Input do Figma (pill, rótulo Label/SM, ajuda opcional) em todas as telas; `PasswordField` traz cadeado e mostrar/ocultar senha.
- **Depois de entrar ou criar a conta:** o app volta para a tela que pediu o login (por exemplo, confirmar a reserva) ou, sem histórico, para o início.
- **Senha:** mínimo de 8 caracteres, a regra da API, alinhada ao Figma (30/11/2026; antes a API exigia 12). Vale para cadastro e troca de senha (`auth.schemas.ts`), refletida no app, no painel e no `openapi.json`.
- **Teclado (Android):** `AuthLayout` usa `KeyboardAvoidingView` com `behavior="padding"` nas duas plataformas. Com edge-to-edge o Android não reduz a janela ao abrir o teclado, então sem isso os campos ficavam atrás dele (30/11/2026).
- **Telefone:** o campo de celular usa máscara progressiva `(DD) 99999-9999` (`src/lib/phone.ts`), no mesmo formato do painel; a API continua validando dígitos (8 a 15).
- **Fora do domínio:** "Lembrar de mim" mudaria a política de sessão de `docs/session.md` (o refresh já fica no SecureStore), e o aceite de termos depende de termos de uso que não existem. Os dois checkboxes não foram implementados.

### Categorias de serviço (autorizado em 28/11/2026)

Proposta do autor para agrupar serviços, servindo de filtro na Home do app e de base para relatório futuro. Aprovado o desenho mínimo abaixo; implementação por fases (API → painel → app).

- **Taxonomia da rede, não da unidade:** `ServiceCategory` (`id`, `name`, `active`) não tem `unitId`; a mesma categoria ("Corte", "Barba", "Combo") vale para toda a marca. Coerente com rede da mesma unidade de marca e evita duplicar a lista por unidade. Custo: editar uma categoria afeta todas as unidades, por isso o CRUD de categorias é exclusivo do OWNER (`assertOwner`), como os outros recursos de rede.
- **Uma categoria por serviço (1→N):** `Service.categoryId` é opcional (`UUID?`, `ON DELETE RESTRICT`). Serviço sem categoria continua válido — a migração não altera os existentes. Many-to-many foi descartado: não é pedido e o filtro/relatório funcionam igual com 1→N. Atribuir a categoria a um serviço é edição comum do serviço, feita pelo MANAGER da unidade (não é operação de rede).
- **Público:** `GET /catalog/categories?unitId=` devolve só as categorias ativas que têm ao menos um serviço ativo naquela unidade (sem chips vazios). `GET /catalog/services?unitId=&categoryId=` filtra por categoria; sem `categoryId`, devolve tudo como antes. A projeção pública de serviço ganhou `categoryId` (pode ser nulo).
- **Desativar, não excluir:** categoria inativa some dos chips públicos, mas preserva as atribuições dos serviços, como serviço/profissional.
- **Relatório (futuro, não implementado):** a reserva não mudou; como guarda `serviceId` e o serviço guarda `categoryId`, o relatório por categoria é um `GROUP BY` quando for autorizado. Nada foi construído para isso agora.

## Componentes por tela no app (28/11/2026)

Pedido do autor para organizar os componentes do app, que estavam declarados dentro dos arquivos de tela. Decisão aprovada: componentes específicos de uma tela ficam em `apps/mobile/src/features/<tela>/`, **um componente por arquivo** (kebab-case), reexportados por um `index.ts` (barrel). Compartilhados continuam em `src/ui.tsx` (base) e `src/cards.tsx` (cards); as rotas em `app/` só compõem.

- **Primeira tela migrada (Home):** `Greeting`, `UnitBar` e `Hero` saíram de `app/index.tsx` para `src/features/home/`. `app/index.tsx` passou a só orquestrar dados e compor.
- **`Section` é compartilhado, não da Home:** cabeçalho de seção (título + "ver todos" opcional + conteúdo) vale para qualquer tela, então foi para `src/ui.tsx`, não para `features/home`.
- **Convenção, não big bang:** as demais telas migram quando forem tocadas; não há valor em reescrever telas estáveis só pelo padrão. Custo: por um tempo convivem telas no formato antigo e novo.

## Navegação por abas com o `Tabs` do Expo Router (28/11/2026)

Pedido do autor para trocar o componente `BottomNav`, renderizado manualmente em cada tela, pela estrutura de abas recomendada pelo Expo Router ([docs](https://docs.expo.dev/router/advanced/tabs/)), mantendo a estilização. Decisão aprovada: **abas padrão** com grupo `app/(tabs)/`.

- **Grupo `(tabs)`:** `index` (Início), `appointments` (Reservas) e `profile` (Perfil) viraram telas de aba; `app/(tabs)/_layout.tsx` usa `<Tabs>` com `tabBar` customizado. Profissionais, serviços e detalhes continuam empilhados pelo Stack raiz, **por cima** das abas, sem a pílula (drill-down clássico). O Stack raiz esconde o header do grupo (`Stack.Screen name="(tabs)" headerShown:false`).
- **Estilização idêntica:** a pílula flutuante (nó 11:224) continua igual, agora como `FloatingTabBar` (antigo `BottomNav`) passada em `tabBar`. A aba ativa vem de `usePathname()` em vez de uma prop `active`. Evita-se importar tipos de `@react-navigation/*` direto (dependência fantasma sob pnpm); o `usePathname` do próprio expo-router basta.
- **"Agendar" segue desabilitada:** é só um botão sem rota na barra, até o fluxo ser definido (`shortcut`).
- **Mudanças de comportamento (aceitas):** a pílula **deixou de aparecer** em Profissionais (agora é push sem barra) e **passou a aparecer** em Perfil (antes não tinha). Perfil reserva `BOTTOM_NAV_SPACE` no fim para a pílula não cobrir o botão "Sair".
- **Rotas de `appointments`:** a lista virou `(tabs)/appointments.tsx` (`/appointments`); `[id]`, `review` e `confirmed` seguem em `app/appointments/` (`/appointments/...`), empilhadas sem a pílula. Grupos de rota não mudam a URL, então todos os links a `/`, `/appointments` e `/profile` continuam válidos.

## Camadas do app cliente: features, hooks, services, components (28/11/2026)

Pedido do autor para organizar o app e refatorar a tela de serviço (`app/services/[id].tsx`). Decisão aprovada, aplicada de forma **incremental** (cada tela migra quando for tocada; o `ui.tsx` monolito e as demais telas seguem como estão até lá).

- **Pastas por responsabilidade em `apps/mobile/src/`:**
  - `features/<tela>/` — componentes e hook específicos de uma tela (um por arquivo, kebab-case, barrel `index.ts`).
  - `services/` — consumo de API: cliente HTTP (`publicRequest`/`availabilityRequest`), tipos de resposta e funções de busca por domínio (`getServiceDetails`, `getSlots`). `catalog.ts` saiu de `src/` para cá.
  - `hooks/` — hooks gerais reutilizáveis: `useCatalogQuery` (saiu de `catalog.ts`), `useBooking` (era `booking.ts`), `useTask` (estava **dentro** do `ui.tsx`).
  - `components/` — componentes gerais não-feature. Nome escolhido por espelhar o painel web (`apps/web/components/` com `components/ui/`); primitivos migram para `components/ui/` conforme o `ui.tsx` for desmembrado. Já moram aqui `price.tsx` e o novo `retry-notice.tsx` (bloco de erro + "Tentar novamente", antes duplicado em cada tela).
- **Telas migradas:** ServiceDetails (`features/service-details/`: hook `useServiceDetails` + `ServiceOverview`, `ProfessionalPicker`, `SchedulePicker`, `BookingBar`, `ContactButton`); lista de profissionais (`features/professionals/`: `useProfessionals` + `ProfessionalsGrid`); perfil do profissional (`features/professional-details/`: `useProfessionalDetails` + `ProfessionalGallery`, `ProfessionalOverview`, `ProfessionalServices`, `ProfessionalBookingBar`). As buscas saíram para `services/catalog.ts` (`getProfessionals`, `getProfessionalProfile`) e o bloco de erro das três telas passou a usar `RetryNotice`. As rotas em `app/` só compõem.

### Redesign do perfil do profissional a partir do Figma (28/11/2026)

O autor pediu o perfil "parecido" com o nó `61:598` ("Futuro · Barbearia · Detalhe"), que é a tela **de estabelecimento** (futura) e traz dados que a API não tem. Decisão aprovada: **adaptar o layout ao perfil do profissional usando só dado real**, sem inventar requisito.

- **Trazido (dado real):** foto-hero (300), galeria de thumbs, nome, endereço da unidade (`UnitGate`), faixa de preço e de duração derivadas dos serviços (`priceSpan`/`durationSpan`), abas Serviços/Sobre (componente `Tabs`, nó 61:640), lista com `ServiceRow` (= "Card Serviço" 9:30) e a barra inferior de CTA.
- **Fora (sem dados, não mockado):** nota/avaliações, horário e selo "Aberto agora", distância, contador "+N" da galeria, abas "Profissionais"/"Avaliações". A galeria é só placeholder (mesmo tratamento de foto vazia do app), marcada com `shortcut`.
- **Ícones:** `lucide-react-native` (convenção do app), não os SVGs do Figma; nenhum asset temporário ficou no código.

### Expediente do profissional no perfil público (28/11/2026)

O autor pediu para exibir o expediente do profissional. Antes só existia na gestão (`GET management/availability/professionals/:id`, com bloqueios e `reason`). Decisão aprovada: **novo endpoint público** `GET availability/professionals/:professionalId/schedule`.

- **Projeção mínima:** devolve `weekly` (7 dias, `intervals` em `HH:MM` no fuso da unidade) e `openNow`; **não** expõe `blocks` nem `reason` (operacionais/privados). Só para profissional e unidade ativos (404 caso contrário), como as demais projeções públicas.
- **`openNow` (atendendo agora):** computado no servidor com o relógio e o fuso da unidade (`localDate`/`localMinute`) — dentro de um intervalo de hoje e fora de bloqueios (início incluso, fim exclusivo). Fica na API porque regra de horário/fuso não roda no aparelho. Vira o badge "Aberto agora"/"Fechado agora" ao lado do nome no perfil.
- **Convenção:** `weekday` é `getUTCDay()` (0 = Dom), igual ao cálculo de slots. Decorator documental `AvailabilityScheduleApi` + `scheduleResponse`; `docs/openapi.json` regenerado.
- **Mobile:** `getProfessionalProfile` virou `getProfessionalDetails` (busca perfil + política + expediente em paralelo); o perfil tem aba própria "Horários" (abas: Serviços · Sobre · Horários) com o cabeçalho "Horário de funcionamento" e a lista por dia (`ProfessionalSchedule`): dia por extenso à esquerda (`LONG_WEEKDAYS`), horas à direita com um intervalo por linha (manhã/tarde separadas na pausa), "Fechado" nos dias sem expediente. Horas em 24h, como o resto do app (não AM/PM da referência).
- **Teste:** `test/availability.test.mjs` cobre o endpoint público (weekly com 7 dias, intervalos, ausência de `blocks`, 404 para id inexistente).
- **Handlers de ação com prefixo `on`:** props e callbacks de ação usam `onChoose`, `onChooseDate`, `onChooseTime`, `onConfirm`, `onRecover`, `onRetry`, etc. (`onPress` dos primitivos do RN permanece).
- **Header centralizado no layout:** nenhuma tela usava o header nativo — todas faziam `headerShown:false`. Agora o `app/_layout.tsx` define `screenOptions={{ headerShown:false }}` e as telas não repetem `<Stack.Screen>`. Só `onboarding` e `appointments/confirmed` mantêm um `<Stack.Screen options={{ gestureEnabled:false }} />` por causa dessa opção.

### Chip selecionado sem nome e contraste do resumo (29/11/2026)

Correção na tela de serviço (nó `38:463`), verificada em dispositivo Android real:

- **Nome do profissional sumindo no chip selecionado (bug):** `styles.chip` tinha `overflow: 'hidden'`; no Android, `overflow:'hidden'` + `borderRadius` grande cria uma camada de hardware que **apaga o texto branco** do chip selecionado (o `Button`, sem overflow, e o `DateChip`, idem, renderizam o branco normalmente). O recorte só era necessário para o riscado do estado desabilitado, então movi `overflow:'hidden'` para `chipDisabled`. Confirmado no aparelho: antes 94 px claros no pill (ruído), depois ~1800 px (o nome branco).
- **Contraste do selecionado:** fundo selecionado escurecido para laranja700 (`action.primaryPressed`, texto branco ~5.2:1, AA) em vez do laranja500 do Figma. Vale para todos os chips via `chipSelected`.
- **Resumo da barra:** o placeholder "Escolha data e horário" usava `text.muted` (neutral400, ~2.3:1); passou para `text.secondary` (neutral600, AA). Só o placeholder; o estado preenchido continua `text.primary`.
- Removido um `console.log` esquecido no `Chip`.
- **Pendência observada (fora do escopo deste ajuste):** aviso de dev "VirtualizedLists should never be nested in plain ScrollViews" na tela de serviço — alguma lista virtualizada (provável `SlotList`/dias) está dentro do `ScrollView` da tela.

### Desmembramento de `ui.tsx`/`cards.tsx` e barra de reserva condicional (29/11/2026)

Continuação da migração incremental das camadas (28/11): o autor pediu para separar os arquivos "soltos" com muitos componentes e ajustar a tela de serviço.

- **`ui.tsx` → `components/ui/`:** um arquivo por primitivo (`button.tsx`, `field.tsx`, `chip.tsx`, `tabs.tsx`…), barrel `index.ts` e `go-back.ts` para o helper compartilhado. A `StyleSheet` compartilhada ficou em `components/ui/styles.ts` (não um componente): mantê-la junta evita erro silencioso de chave de estilo ausente, que o RN ignora e o typecheck não pega. Importadores passaram a usar `.../components/ui`.
- **`cards.tsx` → `components/cards/`:** um arquivo por card (`service-tile`, `service-row`, `unit-row`, `professional-card`, `appointment-card`, `next-appointment-card`), barrel `index.ts` e `shared.tsx` com `Photo`, `RoundIcon`, `initials`, constantes e a `StyleSheet`. Cards são gerais (usados em várias telas), por isso em `components/`, não numa feature.
- **Camada de API para `services/`:** `appointments.ts` e `session-client.ts` (com seus testes) saíram de `src/` para `src/services/`, como `catalog.ts` antes. O glob de teste virou `src/**/*.test.ts` para alcançar as subpastas (antes `src/*.test.ts` deixaria de rodar os testes movidos).
- **Utilitários em `lib/`:** `dates.ts`, `text.ts`, `promotions.ts` e `onboarding.ts` (com seus testes) saíram da raiz de `src/` para `src/lib/` — 5ª pasta, para utilitários puros (formatação de data/texto, cálculo de promoção, flag de onboarding) que não são feature, componente, hook de UI nem consumo de API. Os providers `session.tsx` e `units.tsx` seguem na raiz (contexto app-wide, não utilitário).
- **Barra de reserva só com horário escolhido:** em `app/services/[id].tsx` a `BookingBar` passou a renderizar apenas quando há `slot` selecionado (que já exige profissional + data + hora), em vez de aparecer assim que o serviço carrega.
- **"Erro nas horas" não reproduzido:** os três endpoints públicos de disponibilidade (`policy`, `slots`, `professionals/:id/schedule`) respondem 200 sem autenticação para todas as combinações de serviço/profissional/data do seed. Hoje (domingo) o profissional está fechado e `slots` vem vazio ("Sem horários livres"), que não é erro. Nenhuma mudança na API.
- **Primeiro profissional pré-selecionado na tela de serviço:** `useServiceDetails` passou a selecionar `professionals[0]` quando não há escolha explícita (antes só quando havia um único profissional). Assim a seção "Data e horário" aparece direto, sem o passo escondido de tocar num chip primeiro; o cliente troca de profissional pelos chips e a escolha continua valendo só enquanto aquele profissional atender o serviço. Desvio consciente do fluxo anterior (não do Figma), feito a pedido do autor ao revisar a tela.
- **Instrução na tela de serviço:** a pedido do autor, a seção de profissional virou "Selecione o profissional" com um subtítulo curto (`text.secondary`) "Escolha quem vai te atender", para o usuário não precisar adivinhar o que fazer. Texto não existe no Figma; desvio autorizado.
- **Horários em lista horizontal:** a faixa de horários livres passou a ser um `ScrollView` horizontal (igual à de datas), em vez de grade que quebra linha — pedido do autor.
- **Chip selecionado volta à cor primária:** `chipSelected` voltou de `action.primaryPressed` (laranja700) para `action.primary` (laranja500), a pedido do autor. Reverte o ajuste de contraste de 29/11 (que escurecia para ~5.2:1 AA com texto branco); o laranja500 com texto branco fica abaixo de AA — trade-off aceito pelo autor por consistência de marca.
- **Query de slots montada à mão:** `getSlots` passou a montar `serviceId=…&professionalId=…&date=…` com `encodeURIComponent` em vez de `new URLSearchParams(objeto)`, e `review.tsx` reusa `getSlots` (removida a duplicação).
- **Causa real do "Dados inválidos" em `slots` (corrige a hipótese do bundle):** o `fetch` do app usava `cache: 'no-store'`. O polyfill whatwg-fetch do React Native, nesse modo, acrescenta um cache-buster `?…&_=<timestamp>` à URL. O endpoint `slots` valida a query com `.strict()`, então o Nest recusa a chave extra `_` (`Unrecognized key: "_"`) e devolve 400 — por isso só `slots` quebrava, enquanto `policy`/`services`/`professionals` (sem `.strict()` na query) passavam com o mesmo `_`. Em produção seria igual, não só no Expo Go. **Correção:** remover `cache: 'no-store'` do `publicGet` — o networking do RN não instala cache HTTP por padrão, então a opção não dava frescor; a atualização de disponibilidade já vem do TanStack Query. Diagnosticado tocando a tela no device via adb e logando, no pipe, o objeto recebido pelo Nest. Mantida a validação `.strict()` da API (rejeitar campo extra é regra do `AGENTS.md`).

### Filtro de categoria e busca em cards grandes na Home (29/11/2026)

O autor pediu o filtro de categoria do Figma (nó `36:458`, chips "Todos · Corte · Barba · Combos") e, na busca geral, exibir os resultados em cards maiores "parecidos com o de profissional" (referência externa, não do Figma). Backend já pronto: `GET /catalog/categories?unitId` (categorias ativas com ≥1 serviço ativo na unidade) e `GET /catalog/services?unitId&categoryId` já existiam da gestão de categorias (718b4e3).

- **Reaproveitamento do chip:** o `Chip` com `variant="category"` + `selected` (nó `35:84`) já existia; o filtro é só um `ScrollView` horizontal de chips (`components/category-filter.tsx` — componente geral, usado pela Home e pela Busca, por isso em `components/` e não numa feature). "Todos" = sem `categoryId`. Filtro aplicado no cliente sobre os serviços já carregados (`service.categoryId === category`), sem rota extra — a Home/Busca já traz todos os serviços da unidade e a lista é pequena; o parâmetro `categoryId` da API (`shortcut` no código) fica para quando o catálogo crescer. Na Home, o filtro fica logo abaixo do campo de busca, acima do Hero.
- **Busca é tela própria (pedido do autor):** em vez de trocar seções na Home, a busca virou a rota `app/search.tsx`, empilhada pelo Stack raiz sobre as abas (sem a pílula, igual a Profissionais). O campo de busca da Home virou um `Pressable` (com o mesmo visual do `SearchInput`, `editable={false}` + `pointerEvents="none"`) que navega para `/search`. A tela de busca tem cabeçalho (voltar + `SearchInput` com `autoFocus`), o filtro de categoria e os resultados; sem termo digitado, lista tudo e vai filtrando conforme digita.
- **Dados compartilhados:** o fetch da Home saiu inline da rota para `services/catalog.ts` (`getHome`: serviços + profissionais + categorias + política). Home e `useSearch` (`features/search/`) usam a mesma função e a mesma chave de query (`unitPath('home', …)`), então a tela de busca abre com o cache já quente.
- **`SearchResults` + `ServiceCard` (cards grandes):** `features/search/search-results.tsx` monta serviços e profissionais casados, cada um em card grande. `components/cards/service-card.tsx` não tem nó no Figma; reusa a caixa (`styles.professional*`) do `ProfessionalCard` com dado real do serviço (nome, descrição · duração, preço com promoção, botão "+"). Desvio consciente do Figma, autorizado pela referência externa do autor; sem nota/avaliação (a API não tem).
- **`Service` ganhou `categoryId`:** o tipo do mobile passou a refletir o `categoryId` que a projeção pública (`publicService`) já devolvia.

### Dias fechados desabilitados e primeiro horário pré-selecionado (29/11/2026)

O autor pediu que, na tela de serviço, dias sem atendimento fiquem desabilitados no seletor de data e que o primeiro horário livre já venha selecionado.

- **Sinal de "dia indisponível" = expediente semanal:** a tela passou a buscar o expediente público do profissional selecionado (`getProfessionalSchedule`, endpoint `availability/professionals/:id/schedule` que já existia). Dias cujo `weekday` não tem intervalos ficam desabilitados no `DateChip` (que já tinha estado `disabled`). `weekday` é `getUTCDay()` da data civil, mesma convenção da API. **Limite consciente (`shortcut`):** só desabilita por dia-da-semana fechado; um dia aberto porém cheio (lotado ou todo bloqueado) continua clicável e mostra "Sem horários livres" — saber isso por dia exigiria consultar slots de todos os dias (até 30 requisições). Query por profissional, reusa cache ao alternar.
- **Data padrão pula o dia fechado:** o default deixou de ser "hoje" e passou a ser o primeiro dia atendido (`firstOpenDate`); resolve o caso de abrir no domingo (fechado) e cair direto em "sem horários". A escolha do cliente prevalece, exceto quando ela cai num dia que o profissional selecionado não atende (ex.: troca de profissional) — aí volta para o primeiro dia aberto. Os slots só são buscados depois que o expediente carrega (`!schedule.isPending`), para não consultar o dia fechado antes de pular.
- **Primeiro horário pré-selecionado:** `startAt` virou derivado — `startChoice ?? slots[0]`, igual ao padrão do profissional pré-selecionado (28/11). Trocar profissional ou data zera `startChoice`, então o primeiro horário do novo dia reassume. Como há seleção completa, a `BookingBar` aparece assim que os horários carregam (coerente com a decisão de 29/11 de mostrá-la só com horário escolhido).

### Painel web alinhado à paleta nova do app (29/11/2026)

O autor pediu o painel na mesma identidade do app (que já segue o Figma `KH18ZuKSIPAtkLL4c0WqAn`); o web ainda usava a paleta antiga azul/cinza-frio. Como o painel é inteiro orientado por tokens (variáveis CSS em `apps/web/app/tailwind.css` que alimentam o shadcn/ui, mais `panel.css`/`auth.css`), a mudança foi só de valores — remapear a paleta, sem mexer em componente, layout ou estrutura.

- **Fonte dos valores:** os semânticos de `apps/mobile/src/theme.ts` (laranja `#f87102`/`#d96200`, creme `neutral50 #faf8f3`/`neutral100 #f3f0e9`, texto `neutral900 #1a1916`/`neutral600 #5a564c`, bordas `neutral200 #e6e1d6`/`neutral300 #cfc9bb`, acento suave `orange100 #fff3e8`).
- **De-azular tudo:** o azul `#2457c5` (e `#1c47a3`, `#edf3ff`, `#e3ecfd`, `#d6e3ff`) e os cinzas frios (`#182230`, `#596579`, `#e2e6ec`, `#c9d0da`, `#f0f2f5`, `#fafbfc`, `#6b7588`) foram trocados pelos equivalentes quentes em `tailwind.css` (`@theme inline` + bloco `:root` da sidebar), `panel.css`, `auth.css` e nos valores arbitrários (`bg-[#…]`) dos componentes do painel. Fundo da aplicação passou a creme (`--color-background: #faf8f3`); superfícies (popover/sidebar) continuam brancas.
- **Mantido:** verdes/âmbares/vermelhos de feedback (sucesso, atenção, destrutivo) já correspondiam à intenção da paleta nova e não foram tocados; o bloco `.dark` da sidebar ficou como estava (painel é tema claro, como o app). O nome da variável `--panel-blue` foi preservado (agora com valor laranja) para não espalhar renomeação pelos usos — dívida cosmética.
- **Verificação:** `typecheck` do web passou; mudanças são só de valor (sem impacto de tipos). Não visto em navegador nesta sessão (sem servidor rodando).

### Categoria obrigatória no serviço (29/11/2026)

A pedido do autor, todo serviço passa a ter categoria obrigatória (antes era opcional, "Sem categoria"). Como a API é a autoridade, a regra foi enforçada no servidor **e** no painel.

- **API:** `ServiceDto.categoryId` deixou de ser `z.uuid().nullish()` e virou `z.uuid()` (obrigatório na criação E edição de serviço); `assertAssignableCategory` perdeu o atalho de retorno para `null`/ausente e agora recebe sempre `string`, validando existência e atividade. `pnpm docs:openapi` regenerado (campo entra em `required`). A coluna no banco segue `String?` — regra na camada de aplicação, sem migração nem backfill; serviços legados sem categoria existem no banco, mas qualquer edição via painel/API passa a exigir uma categoria.
- **Painel:** `ServiceEditor` troca `categoryId: z.string().nullable()` por `.min(1, …)`, remove a opção "Sem categoria", usa `placeholder` e exibe erro. Texto de ajuda reduzido para "Usada como filtro no aplicativo." (a frase "geridas pelo dono" — que de fato está correta: `createCategory`/`updateCategory` exigem `assertOwner`, categoria é do OWNER — foi removida a pedido do autor; o gestor apenas atribui categoria existente, não a cria).
- **Dependência nova:** criar serviço agora exige ≥1 categoria ativa (criada pelo dono). Numa unidade sem categorias, o cadastro de serviço fica bloqueado até o dono criar uma — não há tratamento de "sem categorias" na tela; pendência sinalizada ao autor.
- **Testes:** `serviceInput` de `catalog.test.mjs` e os corpos de `management-operations.test.mjs`, `units.test.mjs` e `integrated-flow.test.mjs` ganharam a categoria "Corte" do seed (`30000000-…-0001`); adicionada asserção de que corpo sem `categoryId` é rejeitado (400). `pnpm test:integration` 71/71. Também corrigido um import quebrado pré-existente em `integrated-flow.test.mjs` (`mobile/src/appointments.ts`/`session-client.ts` → `mobile/src/services/...`, não atualizado na reorg do commit 8dda885), que já derrubava a suíte antes desta mudança.

### Painel: marca, sidebar e linhas inativas no padrão do app (29/11/2026)

Ajustes de UI do painel a pedido do autor, alinhando ao design do app (Figma `KH18ZuKSIPAtkLL4c0WqAn`).

- **Nome da marca:** o logotipo no Figma (tela Login, nó `13:27`) é o wordmark **"BARBR"**. O painel usava "Barbearia"; trocado no `Brand` (`panel-ui.tsx`, usado no painel e na tela de auth) e nos títulos de metadata das páginas. Mantido o estilo atual (símbolo de poste + texto Manrope); a fonte/cor do wordmark do Figma (TitanOne laranja) não foram replicadas — fora do escopo pedido. O nome do app nativo (`apps/mobile/app.json`) não foi alterado.
- **Itens do sidebar arredondados:** `[data-slot="sidebar-menu-button"]` ganhou `border-radius: 999px` (pílula), seguindo o padrão de botões/campos do painel e do app.
- **Botão de recolher dentro do sidebar:** o `SidebarTrigger` saiu da barra de topo para o `SidebarHeader` (ao lado da marca). No mobile o sidebar é off-canvas e precisa de um gatilho externo para abrir, então mantém-se um `SidebarTrigger` na barra de topo apenas em telas pequenas (`md:hidden`); o de dentro aparece só no desktop (`hidden md:flex`). Recolhido (modo ícone), a marca some e o botão fica centralizado (`.panel-sidebar-header` em `panel.css`).
- **Linhas inativas nas tabelas:** além do badge Ativo/Inativo, linhas inativas ficam esmaecidas (`bg-muted/30 opacity-60`) com `hover:opacity-100` para o gestor focar quando precisar — aplicado em `catalog-table.tsx` (serviços/profissionais) e `units-manager.tsx` (unidades). Categorias usam lista com switch visível, que já mostra o estado, por isso não foram alteradas.
- **Verificação:** `typecheck` do web ok e Biome sem issues. Não visto em navegador nesta sessão (painel exige login/ManagerGuard; sem servidor rodando).

### Painel: promoções na criação, marca com fonte própria e ajustes (29/11/2026)

Continuação dos ajustes de UI do painel (a pedido do autor, alinhando ao app).

- **Promoções na criação do serviço:** promoções pertencem a um serviço já persistido (API `POST /services/:id/promotions`), então não cabem no corpo de criação. Em vez de mudar a API, o fluxo passou a manter o modal aberto após criar: ao salvar um serviço novo (`catalog-manager.tsx`, `save(..., keepService)`), o modal reabre em modo edição já na aba **Promoções** (resposta do POST reusada como serviço atual; o catálogo é revalidado antes do `onSuccess`). As abas do modal viraram controladas (`serviceTab`).
- **Ação "Adicionar promoção":** nova entrada no menu de ações do serviço (`catalog-actions.tsx`, só serviços) que abre o serviço direto na aba Promoções (`onPromotion`). Ícone `BadgePercent`.
- **Marca BARBR com fonte própria:** removido o símbolo do poste de barbeiro do `Brand`; o wordmark usa a fonte TitanOne (a mesma do app), self-hostada em `apps/web/public/fonts/titan-one.ttf` (copiada de `@expo-google-fonts/titan-one`) via `@font-face` em `panel.css`, na cor da marca (laranja). CSS morto do símbolo (`.brand-symbol/.brand-pole/...`) removido.
- **TitanOne nos títulos de tela:** `.panel-header h1` passou a usar TitanOne (peso único 400, 26px, sem letter-spacing negativo) — experimento pedido pelo autor.
- **Prévia do preço com desconto:** no formulário de nova promoção, o bloco "Preço com desconto" saiu e virou um par `~~preço~~ preço com desconto` ao lado do botão "Adicionar promoção" (`service-promotions.tsx`), atualizado ao vivo conforme o desconto.
- **Gestão de categorias (resposta a dúvida):** já existia; rota `app/(panel)/categories/` → `CategoriesManager`/`CategoryManager`, item do sidebar só para OWNER e escrita com `assertOwner` na API. Não foi criada nesta sessão.
- **Verificação:** `typecheck` do web ok e Biome sem issues. Não visto em navegador nesta sessão (painel exige login).

### Categorias: gestão em tabela/modal e liberação para o gestor (29/11/2026)

A pedido do autor, dois ajustes na gestão de categorias do painel.

- **UI padronizada (tabela + modal):** a tela de Categorias deixou de ser lista inline com rename e switch e passou ao padrão dos outros gerenciadores — `PageHeader` com botão "Nova categoria", tabela (Categoria · Situação com `ActiveBadge` · ações Editar/Desativar-Reativar, linha inativa esmaecida) e modal `PanelDialog` com o novo `CategoryEditor` (nome + switch "Ativa como filtro", react-hook-form + Zod). O antigo `category-manager.tsx` foi removido.
- **Liberado para o gestor (mudança de política, supera a nota anterior desta data):** antes criar/editar categoria exigia `assertOwner` (só OWNER) e o item do sidebar só aparecia para o dono. Agora o **MANAGER** também gerencia: removido o `assertOwner` de `createCategory`/`updateCategory` (e o `managerId` que só servia a ele, no service e no controller) — vale só o `ManagerGuard` do controller; "Categorias" entrou na navegação base do sidebar (Unidades segue exclusivo do dono). O teste de integração que afirmava 403 para o gestor passou a verificar criação (201) e edição (200).
- **Implicação assumida:** categorias são da rede (sem `unitId`); um gestor de uma unidade agora altera a taxonomia que vale para todas as unidades. Aceito pelo autor.
- **Verificação:** typecheck (api+web) ok, unitários api 23/23, integração 71/71 (Postgres real), Biome sem issues. Contrato OpenAPI inalterado pela mudança de categoria.

### Análise de segurança de autorização e UX de acesso negado (29/11/2026)

A pedido do autor, após notar que telas exclusivas eram alcançáveis sem permissão. A skill `security-review` é baseada em diff (`origin/HEAD`) e não rodou aqui; a análise foi manual, focada em autenticação/autorização.

**Resultado: o backend está sólido — a falha era só proteção visual no painel, não autorização real.**

- **Papéis no servidor:** `SessionsService.manager()` rejeita CLIENT (403) em toda rota `management/*` (todas sob `ManagerGuard`); `ClientGuard` rejeita não-CLIENT nas rotas do app; o cliente só lê as próprias reservas (filtro por `CurrentClientId`).
- **Sem escalonamento de privilégio:** nenhuma rota grava `role` (busca no código: só o seed cria OWNER/MANAGER). Cadastro público é `.strict()` e força `role: 'CLIENT'` — papel/hash no corpo são rejeitados. PATCH de perfil só altera nome/telefone. `assign` de gestor exige dono (`assertOwner`) E que o alvo já seja MANAGER (não promove CLIENT); `managerAccounts` e as escritas de unidade exigem `assertOwner`.
- **A vulnerabilidade observada era de UX/visual:** páginas exclusivas (`/units`) eram alcançáveis por URL direta e carregavam em modo leitura (as ações já eram escondidas por `{owner && …}` e bloqueadas no servidor). Correções:
  - **Tela "Acesso negado"** (`AccessDenied` em `feedback.tsx`) com link de volta à agenda.
  - **Trava por papel no `PanelShell`:** gestor em `/units` vê `AccessDenied` (reforço visual; a autorização real segue no servidor). Categorias deixou de ser exclusiva (ver nota anterior desta data).
  - **Toasts de erro** em toda alteração de dados que falha (`catalog-manager`, `categories-manager`, `units-manager`, `service-promotions`): `onError` passou a `toast.error(mensagem)` quando não é erro de sessão, além do banner inline existente.
- **Pendências sugeridas (não feitas):** proteção de página por papel hoje é no `PanelShell` (centralizada) — se surgirem mais papéis/páginas, considerar um mapa `path → papel`. Testar o fluxo de acesso negado em integração/e2e quando houver.
- **Verificação:** typecheck (api+web) ok, Biome sem issues. Não visto em navegador (painel exige login).

### Categorias: reversão para exclusivo do dono e padronização da tela (29/11/2026)

O autor esclareceu o modelo (supera a liberação ao gestor registrada antes nesta data): **o dono (OWNER) monta o catálogo de categorias da rede; cada unidade "ativa" na prática as categorias com que trabalha ao ter serviços ativos nelas** (a projeção pública `/catalog/categories` já devolve só categorias com ≥1 serviço ativo na unidade). Não há ativação por unidade separada a implementar.

- **Reversão da autorização:** `createCategory`/`updateCategory` voltaram a exigir `assertOwner` (com o `managerId` no service e no controller); "Categorias" voltou a ser item de sidebar e página só do OWNER (gestor em `/categories` vê a tela de acesso negado); o teste de integração voltou a afirmar 403 para o gestor. Contrato OpenAPI inalterado.
- **Tela no padrão das outras:** a gestão de categorias passou a usar o menu de ações **⋮** (`CatalogActions`, o mesmo de Serviços/Profissionais) em vez de botões inline, e **desativar agora pede confirmação** em `PanelDialog` (reativar segue direto). Mantidos tabela, badge e linha inativa esmaecida.
- **Campo de desconto em largura total:** no formulário de nova promoção, o campo de desconto passou a ocupar a largura inteira (grid de coluna única), já que a prévia do preço saiu dali (fica ao lado do botão).
- **Verificação:** typecheck (api+web) ok, integração 71/71 (Postgres real), Biome sem issues.

## Painel: tela de visão geral (29/11/2026)

- **Nova rota `/dashboard`** (primeiro item da sidebar, ícone `LayoutDashboard`): resumo da unidade selecionada, reaproveitando os hooks existentes `useCatalog`, `useAgenda` e `usePolicy` — sem endpoint novo.
- **Cartões com dado real:** Serviços e Profissionais vêm de `useCatalog().data` (contagem da lista da unidade); Agendados hoje usa o `total` da agenda do dia (contagem do servidor, não da página). A tabela de prévia mostra os 6 primeiros agendamentos de hoje (primeira página da agenda) com link para `/agenda`.
- **Seções marcadas como futuras:** "Clientes" (cartão), "Serviços mais procurados" e "Ganho do dia" ficam como estado vazio rotulado, porque não há endpoint de agregação. Contagem de clientes não é derivável no cliente (a busca exige termo ≥ 2) e conta é única na rede, não por unidade; faturamento/ranking exigiriam varrer todas as páginas, o que seria incorreto. Implementação dessas agregações fica para uma fase futura.
- **Verificação:** typecheck web ok; Biome sem issues nos arquivos novos/alterados. Telas não abertas em navegador (sem ambiente de UI nesta sessão).

## Cadastro de clientes pelo gestor e agregações do painel (29/11/2026)

- **Cadastro de cliente pelo gestor** (`POST /management/appointments/clients`, ManagerGuard): cria conta `CLIENT` com nome e telefone obrigatórios e **e-mail opcional**. Não aceita papel, senha nem hash (DTO `.strict()`); a senha é um token aleatório inutilizável. O cliente define a própria senha por "esqueci a senha" (exige e-mail).
- **E-mail opcional (migração `20261129120000_client_email_optional`):** `User.email` passou a ser `String?`. O índice único já trata NULLs como distintos no PostgreSQL, então a migração só remove o `NOT NULL`. `publicUser`/busca de clientes/cliente da reserva agora expõem `email` anulável; o painel exibe "Sem e-mail". **Limitação conhecida:** sem e-mail o cliente não recupera senha e **não acessa o app** até um e-mail ser adicionado — é uma conta de histórico/balcão. Não há edição de cliente pelo gestor ainda (futuro).
- **Busca de clientes agora é opcional** (`search` sem mínimo): vazio lista todos os clientes paginados, base da nova página **Clientes** do painel (busca por nome/telefone/e-mail). O teste que exigia 400 para busca curta foi ajustado.
- **Resumo do painel** (`GET /management/appointments/overview?unitId=`, ManagerGuard + acesso à unidade): substitui os placeholders "futuros" do dashboard. Retorna `clients` (total de contas CLIENT na **rede**), `revenueTodayCents` (soma dos **CONCLUÍDOS** de hoje, no fuso da unidade) e `topServices` (5 mais reservados da unidade, `status != CANCELLED`, nome atual do serviço por `serviceId`). As três leituras usam `Promise.all` (consistência aproximada basta num resumo), não uma transação.
- **Ganho do dia** é exibido como valor único (concluídos de hoje), não gráfico por hora: a série temporal exigiria agregação por faixa horária e fica como evolução futura.
- **Verificação:** typecheck (api+web) ok; unitários api 23/23 e web 25/25; integração 72/72 (Postgres real, inclui novo teste de cadastro de cliente e resumo); Biome sem issues; `docs/openapi.json` regenerado. Telas não abertas em navegador (sem ambiente de UI nesta sessão). A migração foi registrada como arquivo versionado e aplicada no banco de desenvolvimento via `ALTER` (o banco local tinha drift pré-existente de outra migração, então `migrate dev` não foi usado para não resetar dados).

## Domínio de clientes: CRUD, pagamentos e e-mail obrigatório (29/11/2026)

Evolui a entrega anterior (cadastro de clientes) conforme decisões do autor; **substitui** a parte de e-mail opcional e o endpoint provisório sob `management/appointments`.

- **E-mail voltou a ser obrigatório.** A migração anterior (`client_email_optional`) foi removida; `User.email` é `String` de novo. A migração `20261129130000_client_management` faz `email SET NOT NULL` e adiciona `active`, `notes` e `birthDate` em `User`, mais a tabela `ClientPayment` e o enum `PaymentMethod`.
- **Módulo próprio `clients`** (`management/clients`, ManagerGuard), separado de `appointments` por ser domínio distinto (CRUD + subrecurso de pagamentos). Clientes são da **rede** (sem escopo de unidade). O endpoint de busca saiu de `management/appointments/clients` para `management/clients`; o seletor de cliente do agendamento manual e a página de clientes passaram a usar o novo caminho. O `overview` do dashboard continua em `management/appointments/overview`.
- **CRUD:** listar (busca opcional, paginada, inclui ativos e inativos), criar (nome, e-mail, telefone obrigatórios; data de nascimento e anotações opcionais; sem senha/papel — senha aleatória inutilizável), detalhar e editar (PATCH parcial; `null` limpa data/anotações).
- **Exclusão = soft delete.** `active=false` preserva histórico, some das listas e **revoga as sessões** do cliente; o login passa a recusar usuário inativo. Reativar devolve o acesso. Não há exclusão física (reservas e histórico são preservados).
- **Histórico de pagamentos (decisão "1 e 2"):** `ClientPayment` são lançamentos **manuais** do gestor (valor em centavos, método `CASH|CARD|PIX|OTHER`, data, observação, autor registrado) — sem gateway nem cobrança real. O detalhe do cliente mostra, além deles, os **atendimentos concluídos derivados** das reservas `COMPLETED` (data, serviço, unidade, valor) e os totais (pago e concluído). Datas civis puras (`birthDate`, `paidOn`) ficam em `@db.Date`, lidas/gravadas como meia-noite UTC.
- **Dashboard:** o card de clientes agora conta apenas CLIENT **ativos**.
- **Verificação:** typecheck api+web ok; unitários api 23/23 e web 25/25; integração 72/72 (Postgres real, inclui CRUD de cliente, pagamentos, soft delete + bloqueio de login e agregação); Biome sem issues; `docs/openapi.json` regenerado. A migração é arquivo versionado; aplicada no banco de dev por `ALTER`/SQL direto porque o banco local tinha drift pré-existente (não usei `migrate dev` para não resetar dados). Telas não abertas em navegador (sem ambiente de UI nesta sessão).

## Seletor shadcn de cliente e seed realista (29/11/2026)

- **Seletor de cliente (agendamento manual)** virou um combobox shadcn: novo `components/ui/popover.tsx` (primitiva Radix via pacote `radix-ui` já instalado — sem adicionar `cmdk` nem `@radix-ui/react-popover`). Como a busca de clientes é **server-side e paginada**, o padrão correto é Popover + lista assíncrona (o `cmdk` filtra no cliente e não serviria). O gatilho mostra o cliente escolhido; o popover tem campo de busca, resultados e paginação; "Limpar" remove a seleção.
- **Banco limpo e seed realista** (autorizado pelo autor): `prisma migrate reset` recriou o schema do zero (resolveu também o drift pré-existente) e o seed agora popula dados fictícios porém coerentes — 8 clientes brasileiros com telefone/e-mail válidos (`@example.com`), data de nascimento e anotações em alguns, 9 reservas (7 concluídas, sendo 4 hoje → "ganho do dia" ≈ R$ 200; 2 confirmadas futuras) e 3 pagamentos manuais, tudo por IDs fixos e idempotente (`prisma/clients-seed.ts`). Senha compartilhada dos clientes no README.
- **Caveat Prisma/IA:** o CLI bloqueia `migrate reset` por um agente sem consentimento explícito; rodei com `PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION` = a mensagem de autorização do autor, após confirmar que o alvo é o banco de **desenvolvimento** local (localhost:5434, compose), nunca produção.
- **Verificação:** typecheck api+web ok; unitários api 23/23 e web 25/25; integração 72/72 (Postgres real, com o seed aplicado). Biome sem issues. Combobox dentro do `PanelDialog` não foi aberto em navegador (sem ambiente de UI nesta sessão) — o foco do popover usa `onOpenAutoFocus` para focar a busca; convém conferir visualmente.

## Detalhe do cliente em abas (29/11/2026)

O diálogo de detalhe do cliente deixou de empilhar tudo num scroll só e passou a usar abas no mesmo padrão dos modais do painel (componente `tabs`, variante `line`, como o editor de serviço): **Dados** (editar + salvar), **Pagamentos** (registrar + lista + total) e **Histórico** (atendimentos concluídos). Ativar/desativar fica como ação no cabeçalho, ao lado do nome e do badge. `forceMount` preserva os rascunhos ao trocar de aba. typecheck web ok, Biome sem issues.

## Ações do cliente na tabela (29/11/2026 — substitui as abas)

Revertido o diálogo único em abas: as ações passaram a ficar na **linha da tabela**, no mesmo padrão das outras telas (menu ⋮ `ClientActions`, espelhando `CatalogActions`). Cada ação abre um diálogo próprio e focado: **Editar** (formulário), **Registrar pagamento** (lançar + lista), **Histórico de atendimentos** (concluídos) e **Desativar/Reativar** (desativar pede confirmação, como no catálogo; reativar é direto). O componente de conteúdo `ClientPanel` recebe `mode` e renderiza só a seção pedida. Desativar/reativar pela tabela usa `useSetClientActive`. typecheck/web test/Biome ok.

## App: cancelar/reagendar em bottom sheet e detalhe em lista (01/12/2026)

Ajuste de UI na tela de detalhes da reserva do app, a partir de prints de referência do autor (sem nó no Figma ainda); adaptado ao `theme.ts` e aos componentes existentes.

- **Bottom sheet próprio (`components/ui/sheet.tsx`)** sobre o `Modal` do React Native, sem adicionar dependência (`@gorhom/bottom-sheet` ou similar não foram instalados): o fluxo é um diálogo simples (scrim, cantos arredondados, fecha no toque fora ou no voltar do Android), não precisa de gestos de arraste/snap points. O scrim (`rgba(26,25,22,.45)`) é constante nomeada no topo do arquivo — o tema não tem token de scrim.
- **Cancelar** passou de formulário inline para sheet **só de confirmação** (pergunta + ações), sem o campo de motivo — a API continua aceitando `reason` opcional, o app apenas não envia.
- **Reagendar** virou sheet que **reusa o `SchedulePicker` da tela de serviços** (datas roláveis + horários, com rótulos opcionais "Escolha a data"/"Escolha o horário") mais o **valor total** e a confirmação. A lógica de datas/horários ficou em `features/appointment-details/use-reschedule.ts` (política via `getPolicy(unit.id)`, horários via `rescheduleSlots`); a confirmação idempotente/recuperação permanece na rota.
- **Dia sem horários é desabilitado e a seleção avança sozinha:** quando a API devolve um dia sem slots (hoje já tarde pela antecedência mínima, ou dia fechado), o hook marca o dia como `disabled` e o padrão pula para o próximo dia disponível — em vez de manter o dia selecionado mostrando "sem horários". A decisão vem da resposta da API (`Availability.date` + `slots`), sem calcular fuso/expediente no app nem buscar o expediente do profissional à parte. Custo: pode disparar buscas sequenciais (hoje, amanhã…) até achar um dia com horários; na prática 1–2.
- **Detalhe em lista:** sem o card verde de destaque — toda a reserva num único cartão de linhas rótulo/valor (status, serviço, profissional, data, horário, duração, unidade, endereço, total), estilo "Review Summary". Cabeçalho "‹ Detalhes da reserva" no padrão de "Dados pessoais" (voltar + título) e as ações **Reagendar/Cancelar** fixas no rodapé (só quando `CONFIRMED`). Removido o botão "Recuperar alteração incerta" da tela; a recuperação continua disponível na aba Minhas reservas.
- **Verificação:** `typecheck`, `test` (30/30) e `build` (bundle Android) ok; Biome sem issues. Telas não abertas em emulador nesta sessão — convém conferir o visual dos sheets e da lista.

## App: estado de erro ilustrado, fundo padronizado e loading com skeleton (02/12/2026)

Ajuste de UX no app do cliente, a partir de prints do autor (sem nó no Figma). Adaptado ao `theme.ts` e aos componentes/estilos existentes.

- **Estado de erro ilustrado (`components/state-view.tsx`):** ícone em círculo + título + mensagem + ações em largura total, no padrão do estado vazio de Minhas reservas e do `SuccessView`. Substitui o texto solto centralizado nos erros de `UnitGate` (Home/busca/catálogo), Minhas reservas e Perfil. O botão **Sair** do erro de Perfil passou a usar a variante `destructive` (vermelha) com ícone `LogOut` — ambos já existiam no `Button`.
- **Fundo padronizado:** os estados de erro/carregamento ficavam sobre o fundo padrão do navegador (mais branco) enquanto as telas usam `color.bg.default` (#FAF8F3). Padronizei todos para `color.bg.default`, igual à Home e a Minhas reservas (é o que o autor chamou de "branco"; manter pureza #FFFFFF exigiria trocar o token em todo o app e divergir do Figma).
- **Loading com skeleton imitando cada tela:** novo primitivo `components/ui/skeleton.tsx` (bloco pulsante com `Animated`, sem dependência nova) e esqueletos dos cards em `components/cards/skeletons.tsx` reusando os estilos reais de `cards/shared.tsx` (batem com o layout). Compostos por tela: `CatalogSkeleton` (Home e Busca — serviços em grade + profissionais), lista de `UnitRowSkeleton` (unidades), grade de `ProfessionalCardSkeleton` (profissionais), Next+Appointment skeletons (Minhas reservas), `ProfileMenuSkeleton` (Perfil), painéis de detalhe (serviço, profissional, reserva), confirmação, revisão e os horários do `SchedulePicker`. Spinners (`ActivityIndicator`) dos estados de lista/conteúdo foram substituídos; os wrappers anunciam "Carregando…" com `accessibilityRole="progressbar"` e os blocos ficam ocultos à acessibilidade.
- **Portões da Home:** o skeleton da Home cobre todo o boot, não só a consulta do catálogo. O `Home()` renderiza `HomeSkeleton` (scaffold + saudação + busca + Hero + `CatalogSkeleton`) enquanto resolve sessão/onboarding, e o `UnitGate` ganhou prop opcional `fallback` para a Home exibir esse mesmo skeleton durante o carregamento das unidades (antes era spinner centralizado).
- **Limites conhecidos:** a Busca lista serviços como cards de linha (`ServiceCard`), mas o `CatalogSkeleton` mostra a grade de `ServiceTile` da Home — placeholder transitório aceitável, sem criar um `ServiceCardSkeleton` à parte. As demais telas que usam `UnitGate` sem `fallback` (busca, profissionais, detalhes) mantêm o spinner centralizado durante o carregamento das unidades.
- **Verificação:** `typecheck` e `test` (30/30) ok; Biome sem issues. Não rodei o bundle Android nem abri emulador nesta sessão — convém conferir o visual dos skeletons e dimensões em device.

## Marca BARBR: alinha docs e seed (03/12/2026)

O rename para **BARBR** (29/11) só tocara a UI (painel web e `theme.ts` do app). Alinhados os resíduos que ainda diziam "Barbearia Aurora": títulos de `README.md`, `CLAUDE.md` e `docs/portfolio.md` viraram "BARBR" (nome da rede). A unidade do seed (`catalog-seed.ts`) passou a `BARBR — Aurora` — BARBR é a marca, "Aurora" o nome da unidade. O upsert mantém `update: {}`, então bancos já populados conservam o nome antigo; só reset/seed novo recebe o atualizado. O nome nativo do app (`apps/mobile/app.json`) segue sem alteração (decisão de 29/11).
