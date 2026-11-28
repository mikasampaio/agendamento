# Autenticação e ciclo de sessão

## Decisão e custo

A API é a autoridade de identidade e papel. Usamos tokens opacos aleatórios de 256 bits, armazenados no PostgreSQL somente como SHA-256. Não há JWT nem segredo de assinatura. A cada chamada protegida o banco verifica sessão, expiração, revogação e papel atual. Custo: consulta ao banco; benefício: logout e troca de senha invalidam acesso imediatamente, sem esperar um JWT vencer.

Acesso dura **15 minutos**; renovação dura **7 dias absolutos desde login**, sem prolongamento deslizante. A renovação troca acesso e refresh atomicamente. Refresh anterior é rejeitado; reutilizar o token imediatamente anterior também revoga a sessão. Tokens mais antigos são rejeitados sem revogar por identificador arbitrário. Duas renovações concorrentes nunca podem aceitar a mesma versão duas vezes. Os clientes coordenam renovação para evitar concorrência legítima.

Se o servidor rotacionar o refresh e a resposta se perder na rede, repetir o token antigo será rejeitado e pode exigir novo login: é o custo de não aceitar replay nem manter uma janela de tolerância.

Cada login cria uma sessão independente. Logout encerra aquela sessão. Recuperação de senha encerra todas as sessões do usuário. Sessões revogadas/expiradas permanecem no banco; uma política de retenção operacional poderá ser definida antes de produção.

## API

Contrato estruturado: [OpenAPI gerado pelo Nest](openapi.json).

Todos os corpos são JSON estritos; campos não previstos são rejeitados, não ignorados. Respostas privadas e de autenticação têm `Cache-Control: no-store`.

| Método e rota                | Corpo / autorização                                | Resultado                                                         |
| ---------------------------- | -------------------------------------------------- | ----------------------------------------------------------------- |
| `POST /auth/register`        | `name`, `email`, `phone`, `password`; público      | Cliente criado, sem hash e sem sessão automática                  |
| `POST /auth/login`           | `email`, `password`; cliente                       | Tokens e usuário público para app                                 |
| `POST /auth/refresh`         | `refreshToken`                                     | Tokens rotacionados e usuário                                     |
| `POST /auth/logout`          | `refreshToken`                                     | Revogação idempotente da sessão mobile                            |
| `POST /auth/web/login`       | `email`, `password`; gestor; Origin exata          | Cookies HttpOnly, usuário e prazo de acesso; nunca tokens no JSON |
| `POST /auth/web/refresh`     | Cookie refresh e Origin exata                      | Rotaciona cookies                                                 |
| `POST /auth/web/logout`      | Cookie refresh e Origin exata                      | Revoga e limpa cookies                                            |
| `GET /auth/me`               | Bearer mobile ou cookie de acesso web              | `id`, `email`, `name`, `phone`, `role`                            |
| `PATCH /auth/me`             | Mesma sessão; `name`, `phone`; cookie exige Origin | Perfil atualizado, sem trocar e-mail/papel/proprietário           |
| `GET /management/me`         | Sessão com papel MANAGER ou OWNER                  | Verificação de acesso ao painel; nenhuma função de agenda criada  |
| `POST /auth/forgot-password` | `email`; público                                   | Mensagem genérica igual para conta existente/inexistente          |
| `POST /auth/reset-password`  | `token`, `password`; público                       | Altera senha e revoga todas as sessões                            |

Falhas de credencial/sessão retornam 401; cliente autenticado tentando gerir recebe 403; entrada inválida ou reset expirado/reutilizado recebe 400; tentativas excessivas recebem 429. Logout não revela se um refresh desconhecido existiu. Tokens precisam seguir o formato esperado; entradas malformadas são rejeitadas antes de consultas UUID.

O login do painel (`/auth/web/login`) aceita MANAGER e OWNER; o login do app (`/auth/login`) aceita somente CLIENT. Além do papel, cada rota de gestão valida por chamada o acesso à unidade do recurso (`UnitAccess`): OWNER acessa todas as unidades e MANAGER só as atribuídas em `ManagerUnit`; sem acesso, a resposta é 403.

O cadastro força CLIENT no servidor e rejeita `role`, `id`, `passwordHash` e outros campos extras. Não existe promoção pública. O gestor vem exclusivamente do seed local, que não sobrescreve ou promove contas preexistentes.

## Senhas e recuperação

Senhas novas usam `argon2.hash()`/`argon2.verify()` com Argon2id: 64 MiB, três iterações e paralelismo quatro. A biblioteca gera o salt aleatório e armazena parâmetros/salt/hash no formato PHC. A chamada assíncrona consome memória e CPU deliberadamente, fora do event loop. O pacote `argon2` acrescenta uma dependência nativa, com binários pré-compilados nas plataformas suportadas. [Referência Nest](https://docs.nestjs.com/security/encryption-and-hashing).

Hashes `scrypt-v1` existentes continuam verificáveis e são substituídos por Argon2id após um login válido no canal permitido. A atualização ocorre na transação que bloqueia o usuário e cria a sessão, preservando a proteção contra reset concorrente. Parâmetros Argon2id antigos também podem ser atualizados via `needsRehash`. Cadastro, reset e seed já produzem Argon2id; nenhuma migração de schema ou redefinição de senha é necessária. Tokens aleatórios continuam usando SHA-256 para armazenamento: não são senhas e não precisam de derivação lenta.

Senha nova: 12–128 caracteres, sem regra de composição artificial ou truncamento. E-mail normalizado para minúsculas. Para usuário inexistente no login há derivação contra hash fictício, evitando uma verificação muito mais rápida.

Reset usa outro segredo aleatório de 256 bits, com hash no banco, validade de 15 minutos e uso único. Novo pedido invalida tokens anteriores. O consumo, alteração da senha e revogação de sessões acontecem na mesma transação; duas submissões simultâneas só podem ter um sucesso. Login verifica novamente a versão do hash sob lock do usuário antes de criar sessão, evitando entrar com a senha antiga durante um reset concorrente.

SMTP local entrega efetivamente ao Mailpit. Se SMTP falhar, o token é invalidado e um aviso genérico sem destinatário/segredo é registrado; a resposta pública continua genérica para não revelar a existência da conta. Não há promessa de entrega externa ou provedor de produção. O link usa fragmento e a página web aplica `no-referrer` e remove o token do histórico; não são registrados corpos de requisição ou tokens. [Referência OWASP de recuperação](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).

## Limite de tentativas

A API usa `@nestjs/throttler` com `ThrottlerModule.forRootAsync`, `ThrottlerGuard` no controller de autenticação e políticas declaradas por `@Throttle()`/`@SkipThrottle()`. Os handlers não incrementam contadores nem lançam 429 manualmente. O guard rejeita excessos antes de validar credenciais ou executar hashing de senha. [Referência Nest](https://docs.nestjs.com/security/rate-limiting).

- Login: 10 por e-mail e 50 por IP em 15 minutos, incluindo tentativas bem-sucedidas. App e painel compartilham ambos os contadores.
- Cadastro: 10 por IP/hora.
- Recuperação: 3 por e-mail e 10 por IP/hora.
- Reset: 20 por IP/15 minutos.
- Renovação: 120 por IP/15 minutos, compartilhados entre app e painel.

Os e-mails são normalizados com o mesmo schema usado na validação da API. Corpos sem e-mail sintaticamente válido continuam sujeitos ao limite por IP; não criam um bucket de e-mail. Guards executam antes do handler, portanto tentativas que resultarão em erro de corpo/origem também podem consumir o limite.

O storage padrão do pacote é em memória. Para preservar os contadores entre processos/reinícios sem adicionar Redis, `PostgresThrottlerStorage` implementa sua interface oficial usando a tabela `RateBucket` já existente. Um upsert SQL atômico evita admitir requisições extras sob concorrência. Só hashes de escopo/identidade são persistidos, nunca e-mails/IPs em texto aberto. O relógio do PostgreSQL determina os prazos; a limpeza periódica remove somente buckets expirados. Não houve alteração de schema nesta migração.

A janela começa na primeira tentativa da chave, em vez de se alinhar às divisões do relógio como na implementação anterior. Ao exceder o limite, começa um bloqueio com duração igual ao TTL da política (15 minutos ou 1 hora). Tentativas durante o bloqueio não prolongam esse prazo. Ao terminar, inicia-se nova janela. Na tabela, `expiresAt` representa o fim da janela ativa ou, se `count > limit`, o fim do bloqueio. Não é uma janela deslizante por requisição.

O pacote emite os headers nomeados `X-RateLimit-*-ip`/`-email` e `Retry-After-ip`/`-email`. O filtro HTTP também expõe `Retry-After` padrão em segundos nos erros 429. O corpo continua com mensagem útil, sem a identidade/chave do contador.

Consulta/edição de perfil, logout, gestão, saúde e documentação não receberam novos limites nesta etapa. As rotas sensíveis de autenticação habilitam suas políticas explicitamente. Não confiamos em `X-Forwarded-For`: a configuração de proxy deve ser feita somente quando a infraestrutura for definida. O tracker padrão do Nest normaliza IPv6; clientes atrás do mesmo NAT continuam compartilhando o limite de IP. O limite por e-mail pode ser usado para atrapalhar temporariamente uma conta: é uma limitação conhecida, sem bloqueio permanente.

Testes com PostgreSQL real cobrem 20 incrementos concorrentes, persistência entre instâncias do storage, expiração sem esperas artificiais, bloqueio sem prolongamento, compartilhamento entre app/painel/IPs, normalização de e-mail, corpos inválidos e tentativa de variar `X-Forwarded-For`.

## App

Somente refresh é persistido em **Expo SecureStore**. Acesso e usuário ficam em memória; senha não é persistida. Dados privados do TanStack Query não são persistidos.

1. Ao abrir, oculta conteúdo privado, processa revogações pendentes, lê refresh e renova.
2. Em sucesso, persiste novo refresh e publica o usuário; agenda renovação no vencimento do acesso.
3. Chamadas que recebem 401 compartilham uma única renovação e repetem a chamada uma vez.
4. Expiração/credencial inválida remove refresh, usuário e cache; exige novo login. Falha de rede na restauração oculta o perfil e oferece retry, sem declarar sessão válida offline.
5. Ao voltar ao primeiro plano, revalida a sessão antes de mostrar novamente o perfil.
6. Logout incrementa a geração da sessão, remove identidade, cancela queries e limpa cache. Respostas de gerações anteriores não atualizam o usuário. Escritas no SecureStore são serializadas; resultado atrasado de login/renovação é revogado.

Sem rede, o app pode garantir **saída local**, mas não pode prometer revogação remota instantânea. Antes de remover a credencial ativa, grava a revogação pendente no próprio SecureStore. Na próxima abertura/entrada, tenta revogar antes de autenticar outra conta. A credencial pendente nunca restaura usuário; se não conseguir conectar, o app informa a limitação. Sem reconexão, a sessão remota vence no prazo absoluto de 7 dias.

[SecureStore SDK 55](https://docs.expo.dev/versions/v55.0.0/sdk/securestore/) protege armazenamento nativo; os testes unitários substituem esse adaptador, não comprovam KeyStore/Keychain em hardware. Código manual de recuperação funciona no Expo Go; esquema `barbearia://` exige build instalado compatível.

## Painel

Cookies `bar_access` e `bar_refresh`: HttpOnly, SameSite=Strict, Path=/, sem Domain; Secure quando API roda com NODE_ENV=production. O navegador nunca recebe tokens em JSON ou Web Storage. Mutação via cookies exige Origin exatamente igual a WEB_ORIGIN, inclusive login/refresh/logout e edição de perfil. CORS permite somente essa origem com credenciais; CORS sozinho não é a proteção CSRF.

A página `/` verifica gestor no servidor, usando cookies e fetch sem cache. Sem acesso válido, redireciona ao login ou à restauração; nenhuma informação pessoal é enviada no HTML inicial. O cliente revalida o papel antes de exibir dados. Toda chamada `/management/*` também passa por ManagerGuard na API: esconder a página não substitui autorização.

Renovação tem promise compartilhada por aba; Web Locks serializa login/logout/refresh entre abas em navegadores compatíveis (HTTPS/localhost). Uma aba verifica se outra já renovou antes de rotacionar novamente. Sem Web Locks, a proteção permanece no servidor, mas renovações concorrentes podem exigir novo login em vez de manter uma sessão ambígua.

Logout oculta usuário antes de chamar a API; falha de rede mantém indicador não secreto de revogação pendente e oferece retry. Após sucesso, limpa cookies e usa navegação completa `location.replace`, evitando restaurar cache privado do roteador. Login/logout publicam apenas um marcador não secreto de mudança em Web Storage para ocultar dados e revalidar outras abas. Dados de perfil/credenciais nunca ficam nesse armazenamento.

Foco, retorno de navegação, visibilidade e verificação periódica (60s) revalidam a sessão; ao ocultar a aba, o conteúdo privado é removido. Falha/expiração oculta dados e exige recuperação/login. Revogação externa é detectada na próxima chamada/verificação, não por push. A API nega imediatamente qualquer nova chamada com sessão revogada.

## Verificações reproduzíveis

`pnpm check`: tipos/lint, hash/validação e testes do cliente de sessão mobile (expiração, cache, troca de conta, renovação simultânea, logout offline e login atrasado).

`pnpm test:integration`: API compilada iniciada em porta aleatória, PostgreSQL e Mailpit reais; testa autorização, ausência de promoção, edição permitida, expiração, replay, cookies/Origin, revogação por logout/reset, reset concorrente e limite de tentativas. Contas de teste têm identificadores únicos; limpeza só dessas contas. Não mede segurança do dispositivo nem entrega SMTP externa.

## Cookies HTTP e documentação no Nest

A API permanece em NestJS 11 com Express: `cookie-parser` lê os cookies e `@Res({ passthrough: true })` permite emitir/remover cookies sem substituir o tratamento de resposta do Nest. O provider `SessionCookies` concentra nomes e opções de emissão/remoção. Sessão, revogação, papel e verificação de Origin continuam sendo validados no servidor.

`@ApiCookieAuth('accessCookie')`/`@ApiCookieAuth('refreshCookie')` e `DocumentBuilder.addCookieAuth()` descrevem o mecanismo no OpenAPI, conforme a [documentação oficial](https://docs.nestjs.com/openapi/security#cookie-authentication). Esses decorators **não autenticam** e não criam cookies. Bearer é documentado separadamente para o app. Login e cadastro permanecem públicos; logout web permite ausência de cookie para manter idempotência.

Em desenvolvimento/teste, `/docs` fornece a UI Swagger e `/docs-json` o contrato gerado. Em produção essas rotas não são registradas. A UI é somente consulta: não tentamos definir cookies HttpOnly pelo botão Authorize nem permitimos Origin da UI para contornar CSRF. Use painel/Postman para executar os fluxos reais.

`pnpm docs:openapi` atualiza `docs/openapi.json` a partir dos controllers, modelos de resposta e schemas Zod de entrada. O arquivo é uma exportação; não deve ser editado manualmente. O gerador requer as variáveis da API, mas não inicia servidor HTTP nem executa consultas de negócio.

### Responsabilidades no código

`AuthService` verifica cadastro/credenciais e atualiza o perfil. `SessionsService` concentra emissão, renovação, autenticação, autorização do gestor e logout. `PasswordRecoveryService` concentra o reset e a revogação transacional de todas as sessões. Entradas HTTP usam classes DTO e `AuthValidationPipe` com os mesmos schemas Zod do OpenAPI. Senhas e tokens não aparecem nas mensagens de validação. As regras de expiração, canal e replay descritas acima permanecem iguais.

### Gestão do catálogo

`/management/catalog/*` reutiliza `ManagerGuard`, que verifica a sessão/papel em cada chamada. Nas escritas com cookie, exige o Origin igual ao WEB_ORIGIN. Clientes recebem 403 em todas as operações, inclusive consulta administrativa. `/catalog/*` é público e só oferece dados necessários de serviços/profissionais ativos. Nenhum token novo é persistido para o catálogo.


### Sessão nas alterações de agendamento

Cancelamento e reagendamento usam a mesma autenticação por chamada: proprietário `CLIENT` no app e `ManagerGuard` no painel, com Origin obrigatório em escritas por cookie. A tentativa incerta mobile (ID, ação, corpo e chave) fica em SecureStore e é limpa na saída, expiração ou troca de conta. Nenhum perfil privado é persistido junto à tentativa; respostas tardias continuam sujeitas à versão da sessão. O painel mantém apenas a tentativa em memória. Detalhes das regras e locks em [architecture.md](architecture.md#cancelamento-e-reagendamento-25102026).


### Operação diária do gestor

Criação manual, busca de clientes, atenção, filtros da agenda e encerramento exigem `ManagerGuard`. Escritas por cookie mantêm Origin obrigatório; busca de clientes não retorna hash, sessão ou token. Balcão não cria usuário nem sessão e não vincula contatos por telefone. Nome/telefone ficam na reserva restrita ao gestor, com `clientId = null`; clientes não conseguem consultar esse registro como se fosse da própria conta. Tentativas incertas de gestão ficam apenas em memória por ID do gestor e sobrevivem à remontagem dos componentes durante revalidação; fechar/recarregar a página perde essa memória.


### Revalidação durante preenchimento e respostas incompletas

Renovação mobile mantém o estado autenticado durante a solicitação para preservar a tela da mesma conta. Uma resposta definitiva de sessão inválida remove credenciais e cache; revalidação não a substitui indevidamente por um estado de erro recuperável. O painel oculta a área privada enquanto verifica a sessão, mantendo os componentes da mesma conta em memória; logout/negação definitiva os removem. Troca de identidade remove formulários anteriores.

JSON de sucesso interrompido é falha incerta nos dois transportes. Chave/corpo de criação e alteração mobile permanecem no SecureStore em rede/5xx e são limpos em sucesso, erro determinístico ou saída/troca de conta. Uma mutação por vez e a conferência da identidade antes do envio impedem competição por chaves e envio atrasado de intenção na conta seguinte. O [relatório integrado](integrated-review.md) separa esses testes do armazenamento nativo e da validação visual, que continuam pendentes.
