# Arquitetura e decisões

## Contexto

Fonte: [escopo no Notion](https://app.notion.com/p/4035713e6e4980d18bd7ca6542523e96). Arquitetura aprovada pelo autor em 24/10/2026, com início sem custo. Fundação, autenticação/autorização, catálogo, configuração de profissionais, disponibilidade, criação e consulta de agendamentos foram implementados. Cancelamento e reagendamento foram autorizados explicitamente em 25/10/2026 e incluídos nos três projetos. A operação diária do painel foi autorizada em 01/11/2026: criação manual para conta cadastrada ou balcão, encerramento, filtros e paginação.

O objetivo é demonstrar competências mobile/front-end em nível Pleno com um fluxo confiável e decisões defensáveis. Trata-se de barbearia fictícia, sem operação comercial ou métricas de uso reais.

## Decisões aprovadas de produto

- Uma unidade, cliente no app e gestor no painel; profissionais sem conta própria.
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
