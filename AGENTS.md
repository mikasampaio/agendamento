# Instruções permanentes de desenvolvimento

## Escopo e autorização

- Produto autoral de portfólio para rede fictícia de barbearias da mesma marca, com múltiplas unidades (autorizado em 18/11/2026; não é marketplace). App cliente Expo/React Native, painel Next.js, API NestJS e PostgreSQL/Prisma.
- Fonte do escopo: https://app.notion.com/p/4035713e6e4980d18bd7ca6542523e96 e decisões humanas registradas em `docs/architecture.md`.
- Etapa atual autorizada: autenticação/autorização, catálogo, estabelecimento, profissionais, expediente, bloqueios, disponibilidade, criação, consulta, cancelamento e reagendamento nos três projetos; operação do painel com criação manual para conta cadastrada ou balcão, encerramento como concluído/não compareceu e filtros/paginação. Evolução para múltiplas unidades autorizada em 18/11/2026 (decisões em `docs/architecture.md`), implementada por fases.
- Não adicionar microsserviços, pagamentos, marketplace, push ou infraestrutura paga por iniciativa própria.
- Não inventar requisitos ausentes. Diferenciar decisões aprovadas, propostas e pendências. Explicar custos relevantes para que o autor consiga defender o projeto em entrevistas.

## Ferramentas e organização

- Node e pnpm conforme `.nvmrc` e `packageManager`; usar pnpm e versionar `pnpm-lock.yaml`.
- TypeScript estrito. API é a autoridade de regras, autorização, preços, disponibilidade e status.
- Na API, seguir por padrão as convenções e soluções recomendadas na documentação oficial do NestJS. Antes de criar infraestrutura própria para configuração, validação, autenticação, autorização, segurança, rate limiting, OpenAPI, módulos, providers, guards, pipes, interceptors ou tratamento de erros, verificar se o NestJS já oferece um padrão adequado.
- Usar somente a documentação oficial da versão compatível com as dependências do projeto como referência técnica do NestJS. Não copiar exemplos mecanicamente: adaptar ao escopo, manter a solução simples e explicar no documento de arquitetura quando houver motivo concreto para divergir do padrão recomendado.
- Não adicionar pacotes do ecossistema NestJS apenas para aparentar conformidade. A dependência deve resolver uma necessidade real, ser compatível com a arquitetura aprovada e ter seu custo justificado.
- Separar módulos por responsabilidade quando houver domínio. Não criar abstrações, pacotes compartilhados ou dependências sem necessidade concreta.
- Usar Nest CLI no desenvolvimento/build para preservar os metadados de injeção. `tsx` é usado para testes sem injeção por construtor e seed; testes HTTP usam a API compilada.
- Manter web e mobile com componentes próprios; compartilhar contratos quando existirem, sem acoplar os clientes ao schema Prisma.
- Toda mudança de banco deve ter migração versionada. Não usar `db push` como processo de entrega. SQL específico do PostgreSQL é aceitável quando necessário para consistência e deve ser documentado/testado.

## Segurança e dados

- Nunca versionar credenciais reais, `.env`, tokens ou dados pessoais. Atualizar apenas exemplos fictícios e documentar cada variável nova.
- Prefixos públicos de Next/Expo nunca recebem segredos. Evitar logs com dados sensíveis.
- Não apagar volumes, redefinir banco ou sobrescrever alterações locais sem autorização explícita para a ação destrutiva.
- Dinheiro em centavos inteiros. Instantes em UTC; políticas e expediente no fuso do estabelecimento.

## Verificação e documentação

- Instalação: `pnpm install --frozen-lockfile`; ambientes: `pnpm env:setup`.
- Rodar `pnpm check` e `pnpm build` após mudanças relevantes. Para infraestrutura/persistência, rodar `pnpm db:up`, `pnpm db:validate`, `pnpm db:migrate` e `pnpm test:integration`.
- Usar PostgreSQL real em testes de concorrência/transação; mocks não provam essas garantias.
- Testar comportamento e falhas relevantes, sem testes que apenas copiem a implementação ou exijam banco quando não precisam.
- Não declarar verificações como concluídas se ferramentas do ambiente impedirem sua execução. Documentar limitações e resultados reais.
- Atualizar README para qualquer mudança de instalação, comandos ou variáveis. Registrar decisões arquiteturais e justificativas em `docs/architecture.md`.
- Tratar acessibilidade e estados de carregamento, vazio, erro e recuperação como parte de cada funcionalidade futura.

## Autenticação

- Preservar o cadastro público exclusivamente CLIENT; não aceitar papel/proprietário/hash em corpos de requisição. Gestor vem do seed local, sem promoção implícita.
- Rotas de gestão devem aplicar ManagerGuard no servidor. Validar identidade/permissão por chamada, além de proteger páginas.
- Sessões opacas, rotação e revogação conforme `docs/session.md`; alterações precisam de testes de expiração, replay, logout e respostas atrasadas.
- Não persistir tokens em Web Storage nem perfis privados no dispositivo. Mobile usa SecureStore para refresh e revogação pendente, com acesso em memória e cache limpo na saída/troca de conta.
- Mailpit é SMTP de desenvolvimento, sem entrega externa. Não descrever captura local como integração de produção.
- Manter `docs/openapi.json`, `docs/session.md` e exemplos de ambiente coerentes com o comportamento implementado.

## Estilo e análise estática

- Priorizar espaçamento visual: separar métodos, declarações e blocos lógicos com uma linha em branco. Dentro de métodos, separar preparação de dados, consultas/transações, validações, efeitos e retornos; manter juntas apenas as instruções da mesma etapa. Evitar código visualmente compacto e preservar os espaçamentos já adicionados pelo autor.

- Usar Biome na raiz para lint, formatação e organização de imports. `pnpm lint` verifica sem escrever; `pnpm lint:fix` aplica correções seguras; `pnpm format` somente formata. CI usa `pnpm check`.
- Preservar imports de classes usadas em injeção de dependência no NestJS: `emitDecoratorMetadata` precisa desses valores em runtime. `useImportType` fica desabilitada nos arquivos da API por esse motivo.

## Configuração da API

- Usar `ConfigurationModule`/`ConfigService` tipado. Validar ambiente com Zod uma vez na inicialização e manter os grupos `app`, `database` e `mail`.
- Não ler `process.env` em serviços/controllers. Entradas independentes (seed/Prisma/testes) podem carregar seu ambiente e devem compartilhar a validação quando precisarem da configuração da API.
- Erros de ambiente devem informar nomes de variáveis, nunca URLs com credenciais, senhas ou tokens.

## Organização e DTOs de autenticação

- Manter cadastro/login/perfil em `AuthService`, ciclo de sessão em `SessionsService` e recuperação de senha em `PasswordRecoveryService`. Preservar locks/transações ao reorganizar esses fluxos.
- Corpos HTTP devem usar classes em `auth/dto/` com schema Zod estático e `AuthValidationPipe`. Não confiar apenas na anotação TypeScript; manter rejeição de campos extras e normalização em runtime.
- Importar DTOs como valores nos handlers para preservar metadados do Nest. Documentar cada corpo com `AuthBody(Dto)` usando o mesmo schema da validação; não duplicar regras com outra biblioteca.

## Cookies e contrato OpenAPI

- Preservar `SessionCookies` como configuração central de emissão/remoção. Manter HttpOnly, SameSite Strict, Secure em produção e opções de path consistentes no logout.
- `ApiCookieAuth`/`ApiBearerAuth` documentam segurança; nunca substituem autenticação/guards reais. Não aplicar autenticação global a rotas públicas no Swagger.
- Cada endpoint deve usar um decorator documental composto, definido no `http/*.openapi.ts` do domínio com `applyDecorators`. Controllers não devem acumular decorators ou imports diretos de `@nestjs/swagger`; manter comportamento HTTP, guards e pipes fora dos decorators exclusivamente documentais.
- Atualizar `docs/openapi.json` com `pnpm docs:openapi`; não editar a exportação manualmente. Não ampliar Origin nem remover CSRF para permitir execução pela UI Swagger.

## Rate limiting

- Usar `ThrottlerModule`, `ThrottlerGuard` e `Throttle`/`SkipThrottle`; não recolocar contagem manual nos handlers. Declarar políticas sensíveis no arquivo central.
- Preservar os escopos compartilhados app/painel e a normalização de e-mail. Não usar headers de proxy como identidade sem configuração explícita de proxies confiáveis.
- O storage PostgreSQL implementa o contrato oficial do pacote. Testar concorrência e persistência com banco real; não substituir silenciosamente por memória.

## Catálogo

- Unidades com ID próprio (a chave fixa 1 vale só até a migração da v2). Valores em centavos inteiros, durações em minutos e fuso validado pelo Intl (IANA).
- Gestão aplica ManagerGuard e Origin obrigatório em escritas por cookie. Público recebe projeções mínimas apenas de registros ativos.
- Não excluir serviços, profissionais ou habilitações para desativar. Preservar registros e relacionamentos com active/enabled. Seleção deve revalidar serviço, profissional e habilitação juntos na API.
- Seed usa IDs fixos e não sobrescreve edições/desativações ou expedientes existentes. Reservas preservam nome, preço e duração do serviço confirmados.

## Disponibilidade

- `AvailabilityModule` centraliza políticas, expediente, bloqueios e cálculo de slots. Clientes não devem reproduzir a regra nem formatar horários com o fuso do dispositivo; usar datas civis e `localTime` retornados pela API.
- Intervalos usam início incluso e fim exclusivo. Slots começam em múltiplos de 15 minutos, precisam conter a duração inteira e podem ser consecutivos. Política inicial: antecedência mínima inclusiva de 60 minutos e início no máximo 30 dias após o instante do servidor.
- Escritas de configuração e confirmações obtêm o mesmo lock do profissional. Configuração rejeita com 409 mudanças que invalidem reserva futura não cancelada; confirmação revalida catálogo, expediente, bloqueios e conflitos. Consultar slots nunca é garantia.
- Persistir instantes de reservas em UTC. Interpretar expediente, bloqueios, datas solicitadas e políticas no fuso da unidade. Não usar o timezone do processo, navegador ou celular como fonte de regra.

## Agendamentos

- Criação pelo app é exclusiva de cliente autenticado e não aceita proprietário ou status. Criação manual exige ManagerGuard e seleção explícita de conta CLIENT ou contato de balcão sem vínculo automático. Preço, duração, término e estado inicial são definidos no servidor.
- Toda confirmação usa transação, lock do cliente e do profissional, revalidação de disponibilidade e constraints de exclusão PostgreSQL para profissional e cliente. Intervalos são semiabertos; `CANCELLED` não ocupa agenda.
- `Idempotency-Key` pertence ao cliente e à operação. Mesma chave e mesmo conteúdo retorna a mesma reserva; conteúdo diferente retorna 409. Reserva, evento `CREATED` e resultado idempotente são persistidos atomicamente.
- O app mantém somente a tentativa incerta no SecureStore até recuperar/repetir com a mesma chave. Não criar nova chave após timeout. Limpar a tentativa em sucesso ou erro determinístico.
- Cliente só consulta as próprias reservas. Rotas de agenda e detalhes do painel aplicam `ManagerGuard` e não substituem a autorização por proteção visual.


## Operação do painel

- Contatos de balcão pertencem à reserva, com nome e telefone; nunca vincular/criar conta automaticamente por coincidência de contato.
- Criação manual reusa disponibilidade, snapshots, transação, locks e idempotência da criação do app; respeita a mesma janela de 60 minutos a 30 dias.
- Somente gestor pode encerrar `CONFIRMED` como `COMPLETED` ou `NO_SHOW`, a partir do instante de início inclusive. Estados finais não aceitam novas transições ou alterações comuns; replay idempotente não duplica eventos.
- Conclusão/falta preservam o intervalo ocupado. Toda ação registra autor e instante; novas transições também registram estado anterior/novo.
- Desativação preserva reservas futuras. Exibir impacto no catálogo, avisos na agenda/detalhe e lista paginada de atenção. Não trocar serviço/profissional nem cancelar automaticamente.
- Listagens de agenda, atenção e busca de clientes são paginadas e restritas ao gestor. A busca não retorna hashes/sessões.

## Múltiplas unidades

- Rede da mesma marca, não marketplace. Serviços, promoções e profissionais pertencem a uma única unidade; habilitação só entre serviço e profissional da mesma unidade.
- Políticas de antecedência, janela e prazo de alteração são da rede. Expediente, bloqueios, datas e promoções usam o fuso da unidade.
- Conta de cliente única na rede. O cliente não pode ter reservas sobrepostas, mesmo em unidades diferentes. Reagendar não troca de unidade.
- A reserva guarda a unidade (derivada do profissional e validada na transação) e a fotografia de nome/endereço da unidade na confirmação.
- Papéis: OWNER (rede) e MANAGER atribuído a unidades. Toda rota de gestão valida, no servidor e por chamada, o acesso à unidade; proteção visual não substitui. Cadastro público continua exclusivamente CLIENT.
- Desativar unidade preserva reservas futuras, sinaliza na atenção e bloqueia novas reservas; não cancelar automaticamente. Mudar profissional de unidade ou o fuso exige ausência de conflito com reservas futuras (409).
