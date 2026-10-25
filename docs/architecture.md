# Arquitetura e decisões

## Contexto

Fonte: [escopo no Notion](https://app.notion.com/p/4035713e6e4980d18bd7ca6542523e96). Arquitetura aprovada pelo autor em 24/10/2026, com início sem custo. Fundação, autenticação/autorização, catálogo, configuração de profissionais e disponibilidade foram implementados. Confirmação e gestão de reservas continuam fora desta entrega.

O objetivo é demonstrar competências mobile/front-end em nível Pleno com um fluxo confiável e decisões defensáveis. Trata-se de barbearia fictícia, sem operação comercial ou métricas de uso reais.

## Decisões aprovadas de produto — implementação futura

- Uma unidade, cliente no app e gestor no painel; profissionais sem conta própria.
- Um serviço e um profissional por reserva; confirmação automática; pagamento presencial, sem controle financeiro.
- Cliente: antecedência mínima de 1h, janela de 30 dias e cancelamento/reagendamento até 2h antes. Informar antes da confirmação quando a reserva já estiver fora do prazo de alteração.
- Gestor pode registrar atendimento imediato, respeitando expediente, bloqueios e conflitos.
- Reagendamento altera apenas data/hora, preservando serviço, profissional, preço e duração. Serviço/profissional desativado exige resolução pelo gestor.
- Mudança de preço/duração durante a revisão exige nova revisão antes da confirmação.
- Android primeiro; iOS e push ficam para evolução. Nenhum serviço pago nesta etapa.
- Conclusão/falta não deve disponibilizar o restante do intervalo previsto.

O restante dos fluxos, permissões, histórico e critérios de qualidade segue o escopo lido. Limites inclusivos de prazos, referência exata dos 30 dias, alinhamento dos slots e resolução de desativações pelo gestor precisam de exemplos de aceite antes da implementação do domínio.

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
2. Mudanças de expediente/bloqueios já obtêm lock do profissional e validam reservas futuras na mesma transação. A futura confirmação deve obter o mesmo lock antes de validar/inserir, fechando a corrida entre confirmar e cadastrar folga. Custo: breve serialização por profissional.
3. Persistir idempotência por autor, operação, chave e conteúdo. Reserva, histórico e resultado da tentativa gravados juntos. Após timeout, consultar/repetir a mesma tentativa; chave reutilizada com conteúdo diferente é rejeitada.
4. Reagendamento em transação única: se destino falhar, preservar original. Transições de status e mudanças de catálogo também exigem validação transacional.
5. Autenticação implementada conforme escopo: renovação no armazenamento seguro mobile, cookie HttpOnly no painel e sessões revogáveis no servidor. Custo: expiração, renovação, logout e proteção CSRF nas operações web. Implementadas nesta etapa; detalhes e limites em [fluxo de sessão](session.md).
6. Dinheiro em centavos inteiros; instantes em UTC e expediente/políticas em America/Sao_Paulo. Agendamentos preservam fotografia de nome, preço e duração do serviço.

## Qualidade e entrega

CI instala com lockfile congelado, prepara ambientes fictícios, sobe banco, valida/aplica migrações, roda lint/tipos/testes e compila os três projetos. Testes sem banco e integração têm comandos distintos; banco ausente causa falha explícita na integração.

Na evolução: testes unitários de políticas/cálculo; integração PostgreSQL real para concorrência, autorização, idempotência e rollback; poucos fluxos ponta a ponta app/painel. Mocks ou SQLite não comprovam garantias PostgreSQL.

Build mobile atual exporta JavaScript/assets Android; não gera APK/AAB. Não há publicação automática ou serviço pago contratado. Hospedagem gratuita, provedor de e-mail para recuperação e distribuição instalável permanecem para escolha posterior, verificando limites na ocasião.

## Sequência posterior

1. Contrato/modelo/autenticação e seed fictício reproduzível.
2. Catálogo, profissionais e disponibilidade.
3. Reserva completa com concorrência e idempotência.
4. Gestão de atendimento e histórico.
5. Acessibilidade, publicação, build de demonstração e evidências para entrevista.

Registrar decisões futuras com problema, escolha, alternativa relevante, custo e teste comprobatório. Evitar ferramentas e funcionalidades adicionadas apenas para aumentar a complexidade.

## Compatibilidade de dependências

O workspace usa `nodeLinker: hoisted` para compatibilidade previsível do Metro e uma lista explícita `allowBuilds` para scripts nativos das dependências. Dois overrides resolvem incompatibilidades transitivas observadas: `@types/react-dom` fica na linha 19.2 coerente com React, e `schema-utils` em 4.3.3 mantém compatibilidade com o webpack usado pelo Nest CLI. Revisar/remover esses overrides quando as dependências de origem forem atualizadas.

## Atualização — autenticação/autorização (25/10/2026)

Implementados cadastro restrito a cliente, sessões opacas revogáveis (15 minutos / 7 dias), perfil, renovação/rotação, logout, reset de uso único, proteção por papel e tentativas persistidas. A escolha de sessão opaca evita JWT e permite revogação imediata com uma consulta por chamada. Argon2id pelo pacote `argon2` é uma opção documentada pelo Nest e compatível com a versão 11 do projeto; o custo é uma dependência nativa e 64 MiB por derivação, com migração dos hashes scrypt existentes durante login válido; Prisma Client, adaptador PostgreSQL, Zod, cookie-parser, nodemailer, SecureStore e TanStack Query têm consumidores concretos nesta etapa.

O painel verifica permissão no servidor e na API, sem perfil privado no HTML inicial; o app persiste somente refresh no SecureStore e descarta respostas de sessões antigas. Mailpit é ferramenta local de teste de SMTP, sem entrega externa. Não há integração de produção de e-mail validada.

Os detalhes, decisões de CSRF/cookies, limites, logout offline e testes estão em [session.md](session.md). Permanecem pendentes a validação em aparelho Android e a implantação pública com HTTPS, SMTP externo e topologia de cookies adequada. Nenhuma funcionalidade de agenda foi adicionada.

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

Etapa autorizada pelo autor: catálogo, profissionais e unidade nos três projetos. Agenda, expediente e reserva continuam fora desta entrega. `CatalogModule` contém consultas públicas e gestão com DTOs Zod; o módulo importa a autorização existente, sem replicar login ou criar outro banco. `AuthModule` exporta `ManagerGuard` e `SessionsService` para esse consumidor concreto. O guard exige Origin nas escritas autenticadas por cookie, além da permissão atual de gestor consultada no servidor.

A unidade usa chave fixa 1 e restrição CHECK no PostgreSQL; a API não cria outras unidades. Contato é telefone nesta entrega e o fuso é validado via Intl. Serviços têm valor em centavos e duração inteira em minutos. As constraints do banco também impedem preço negativo e duração fora de 1–1440 minutos; comprimentos e esse teto são limites técnicos, não novas regras de negócio.

`Service` e `Professional` usam `active`; `ProfessionalService` tem chave composta e `enabled`. Desativação não remove registros nem vínculos. Retirar uma habilitação desabilita a linha; adicioná-la novamente reativa a mesma linha. FKs usam RESTRICT e não há endpoints DELETE. Edições simultâneas das habilitações obtêm lock do profissional antes de substituir o conjunto, na mesma transação. O custo é serializar brevemente edições daquele profissional; evita uma união acidental das escolhas de duas requisições. Não há log de auditoria/versionamento nesta etapa; reservas futuras persistirão a fotografia dos valores, conforme a decisão aprovada.

Consultas públicas usam projeções explícitas, omitem estado interno e só oferecem registros ativos. A validação de seleção exige serviço ativo, profissional ativo e habilitação vigente no filtro da API, sem confiar nos dados mantidos pela tela. Essa resposta representa a seleção naquele momento, sem guardar uma reserva ou garantir disponibilidade futura. Ao implementar reservas, a condição precisará ser revalidada na transação de confirmação.

O app usa TanStack Query já instalado, sem persistir catálogo em disco. Faz novas consultas ao focar, retomar ou atualizar manualmente e descarta a seleção durante atualização; cada toque em profissional consulta a combinação atual no servidor. O painel usa a API com cookies e renovação existente. Dados de gestão ficam em memória e seu componente é desmontado ao ocultar/encerrar ou perder a validação da sessão; a verificação periódica em primeiro plano não desmonta formulários válidos. Sem polling do catálogo: atualizar é explícito e o formulário informa sucesso/erro.

O seed cria três profissionais e três serviços de durações diferentes com IDs fixos, preservando edições e desativações existentes. Habilitações iniciais só são inseridas ao criar o profissional; executar novamente não restaura vínculos removidos. A migração é aditiva, sem reset do banco. A suíte HTTP usa PostgreSQL real para demonstrar autorização, atualização das projeções públicas e preservação de linhas após desativação; só seus próprios fixtures são removidos na limpeza de testes.

## Expediente, bloqueios e slots

`AvailabilityModule` separa o cálculo temporal do catálogo. O endpoint público recebe `serviceId`, `professionalId` e uma data civil `YYYY-MM-DD`; revalida serviço, profissional e habilitação e usa a duração atual do serviço. O servidor lê o fuso da unidade e devolve instantes UTC junto de `localTime`, de modo que o celular não converta a regra para seu próprio fuso.

Expediente é uma coleção de intervalos em minutos desde meia-noite por dia da semana. Mais de um intervalo representa almoço. Bloqueios usam data civil, intervalo e motivo. DTO e serviço rejeitam datas/horários inválidos, dias duplicados e intervalos sobrepostos. A migração acrescenta constraints básicas de faixa no PostgreSQL; a validação relacional permanece no domínio porque envolve conjuntos enviados juntos.

Slots são gerados a cada 15 minutos, sempre contidos em um único intervalo de trabalho. Conflito usa intervalos semiabertos: `início < fimExistente && fim > inícioExistente`. Assim, fim igual ao próximo início é permitido. Reservas `CANCELLED` não ocupam; confirmado, concluído e falta continuam ocupando a duração prevista. A política inicial aceita início exatamente uma hora após o relógio do servidor e até exatamente 30 períodos de 24 horas. Esse limite por instante foi escolhido para ser objetivo; se o produto preferir “fim do 30º dia civil”, o contrato e testes deverão mudar juntos.

A escrita de configuração substitui expediente e bloqueios atomicamente. Primeiro bloqueia a linha do profissional, busca reservas futuras não canceladas e verifica se cada uma continua inteiramente no expediente e fora dos bloqueios propostos. Em conflito, retorna 409 com IDs e instantes e não persiste alteração. A tabela `Reservation` contém somente os campos necessários ao cálculo e à fotografia futura; não existem endpoints de criação nesta etapa.

Consultar disponibilidade não cria hold nem garantia. A confirmação futura deve, sob o mesmo lock do profissional, revalidar catálogo, configuração, bloqueios e conflitos antes de inserir. A restrição de exclusão PostgreSQL e idempotência continuam pendentes para a etapa de confirmação; não foram simuladas por uma consulta prévia.
