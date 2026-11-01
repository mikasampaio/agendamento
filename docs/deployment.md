# Publicação e configuração de produção

## Estado e proposta antes de contratar

Preparação em 01/11/2026. Nenhum serviço foi criado, vinculado ou publicado nesta entrega. Não há URL pública, APK/AAB assinado ou vídeo gravado comprovado. Os domínios `.example` nos templates são marcadores reservados, não links de acesso. A execução local continua sendo o caminho disponível ao avaliador.

Proposta para uma demonstração pessoal, fictícia e somente leitura; confirmar planos, limites e contas com o autor antes da publicação:

| Uso              | Serviço proposto        | Custo e restrições                                                                                                                                                                                                                                                                               |
| ---------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Painel Next.js   | Vercel Hobby            | US$ 0 dentro das cotas; restrito a uso pessoal não comercial. Exceder limites pode suspender recursos. [Plano oficial](https://vercel.com/docs/plans/hobby).                                                                                                                                     |
| API NestJS       | Render Web Service Free | US$ 0 dentro das cotas, sem garantia de disponibilidade. Suspende por inatividade e tem partida a frio. Não serve como recomendação para operação comercial. Bloqueia SMTP nas portas 25/465/587. [Limites oficiais](https://render.com/docs/free).                                              |
| PostgreSQL       | Neon Free               | US$ 0 dentro das cotas de computação e armazenamento. Selecionar PostgreSQL 17 e banco dedicado; a oferta lista `btree_gist`. Confirmar permissão para criar a extensão e aplicar as migrações. [Preços](https://neon.com/pricing), [extensões](https://neon.com/docs/extensions/pg-extensions). |
| APK de avaliação | Expo EAS Free           | US$ 0 dentro da cota de builds, com fila de baixa prioridade. Depende de conta Expo, projeto vinculado e assinatura Android. [Preços](https://expo.dev/pricing).                                                                                                                                 |

Preços consultados nas fontes oficiais acima; não são garantia de gratuidade futura. Não ativar upgrade automático, cartão, domínio pago, loja ou serviço pago sem decisão do autor. Planos pagos, tráfego, câmbio, impostos, domínio próprio e SMTP podem gerar custos; revisar a cotação do provedor no momento da contratação. Não há estimativa de carga medida nem teste de desempenho que justifique um plano pago.

A demo pública bloqueia recuperação de senha e qualquer alteração; por isso não precisa enviar e-mail. Os campos SMTP do template são explícitos para satisfazer a validação de produção, mas **não representam integração ativa**. Um ambiente completo com escrita exige remetente verificado, credenciais SMTP privadas e hospedagem com saída SMTP compatível; o Render Free proposto não atende esse fluxo. Mailpit é exclusivamente local. Não publicar o gestor local com privilégios irrestritos.

## Configuração externa necessária

- Repositório e revisão exata a publicar, permissões das integrações GitHub e contas do autor nos provedores.
- Projeto Neon, PostgreSQL 17, banco `agendamento_demo` (ou prefixo `agendamento_demo_`), usuário e conexão TLS privada. Não usar base de clientes reais. Separar credencial de migração da credencial da aplicação quando possível; esta precisa somente das permissões das tabelas em runtime, sem DDL.
- Origem HTTPS real da API e do painel. Não há domínio comprado ou DNS configurado nesta entrega.
- Variáveis no painel dos provedores, usando os arquivos `.env.production.example` como referência. Nunca enviar `.env` ao Git ou pôr `DATABASE_URL` em `NEXT_PUBLIC_*`/`EXPO_PUBLIC_*`.
- Projeto Expo vinculado, proprietário, identificador Android definitivo, keystore e ambiente `preview` com `EXPO_PUBLIC_API_URL` HTTPS. Revisar termos e cotas antes de disparar build.
- Responsável por disponibilidade, atualizações de segurança, consumo de cotas e restauração da demo. Contas compartilhadas podem sofrer limitação temporária de login; não remover rate limiting para contornar isso.

## Banco e migração de release

Executar em terminal seguro com as variáveis do ambiente alvo fornecidas por um gerenciador de segredos. Não copie a conexão para comandos versionados ou logs. O Prisma também carrega `.env` local: confirme o destino sem imprimir credenciais antes de executar. Nunca rode a suíte de integração contra uma base pública ou dados reais.

1. Fixar revisão, Node/pnpm conforme repositório. Instalar com `pnpm install --frozen-lockfile`.
2. Antes de migrar uma base existente, obter backup/snapshot privado e testar restauração em **outro banco**, com a ferramenta do provedor ou `pg_dump`/`pg_restore` compatíveis com PostgreSQL 17. Não enviar backups como artefato público de CI.
3. Usar conexão **direta**, sem pool em modo transação, para `pnpm db:validate`, `pnpm db:status`, `pnpm db:migrate` e novamente `pnpm db:status`. Uma única execução de migração por release; não executar em toda inicialização de instância. O deploy usa apenas migrações versionadas (`migrate deploy`), incluindo extensão e constraints; não usa `db push`, reset ou edição manual do schema.
4. Somente no banco fictício dedicado, com `DEMO_MODE=true`, executar `pnpm demo:seed`. O seed local `pnpm db:seed` é proibido em produção. A API pública também deve iniciar com `DEMO_MODE=true`.
5. Compilar e subir API, depois painel; executar os testes de fumaça abaixo. Se falhar, suspender o acesso público e corrigir. Reverter código somente se compatível com o schema aplicado; não desfazer migração destrutivamente. Preferir nova migração corretiva e restauração em outra base quando necessário.

A migração precisa de `CREATE EXTENSION btree_gist`. O banco mantém a última proteção contra sobreposição; não remover a constraint para fazer um deploy passar. Para a primeira publicação, validar estas etapas no provedor escolhido: sucesso local não comprova compatibilidade remota.

## API no Render

Web Service Node com raiz do repositório, versão de Node de `.nvmrc`, pnpm de `packageManager` (habilitar/instalar a versão fixa se a imagem não fornecer). Build: `pnpm install --frozen-lockfile && pnpm --filter @agendamento/api build`. Start: `pnpm --filter @agendamento/api start`. Health check: `/health`; é liveness do processo, não prova acesso ao banco. `HOST=0.0.0.0`; respeitar `PORT` fornecida pelo serviço. Configurar as demais variáveis de [apps/api/.env.production.example](../apps/api/.env.production.example).

No plano Free, migração e seed devem ser executados do terminal seguro acima; não depender de shell remoto ou job pago. API armazena dados apenas no PostgreSQL, sem depender do disco efêmero. Não publicar Mailpit, Postgres local ou Swagger de desenvolvimento. OpenAPI versionado é a documentação pública disponível.

O projeto não confia arbitrariamente em `X-Forwarded-For`. O endereço usado para rate limiting pode ser compartilhado atrás de proxies. Validar a topologia e políticas de proxy confiável antes de uso real; não adicionar `trust proxy=true` genericamente. Falta validar comportamento real dos proxies, cookies e TLS nos provedores.

## Painel na Vercel e cookies

Criar projeto Next.js com Root Directory `apps/web` e acesso aos arquivos do workspace fora da raiz. Install: `pnpm install --frozen-lockfile`; Build: `pnpm --filter @agendamento/web build`; output padrão Next.js. Selecionar Node compatível com `.nvmrc`. Usar [apps/web/.env.production.example](../apps/web/.env.production.example) como referência.

`NEXT_PUBLIC_API_URL=/api` faz o navegador chamar a mesma origem do painel. `API_INTERNAL_URL` aponta para a origem HTTPS real da API, sem barra final; o Next encaminha `/api/:path*` por rewrite e o servidor consulta diretamente essa origem na validação da página. Configure essa variável **no build e em runtime**; mudar o destino exige rebuild. O app Android chama a API diretamente.

Assim, os cookies HttpOnly sem Domain pertencem à origem do painel. Preservar `SameSite=Strict`, `Secure` em produção, Origin exato e CORS da API limitado a `WEB_ORIGIN` do painel. Não relaxar cookies/CSRF para conectar domínios de provedores diferentes. SSR já encaminha explicitamente o cookie de acesso. Referência: [rewrites oficiais do Next](https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites).

Não apontar previews de PR ao banco da demo nem disponibilizar segredos a forks. Mudança de origem exige ajustar `WEB_ORIGIN`, links e rebuild do app/painel. Na publicação real verificar login, refresh, SSR, logout e rejeição de Origin incorreto pelo proxy; preparação local não valida a plataforma.

## Android

O comando `pnpm build` exporta JS/assets Android; **não** produz APK/AAB. [eas.json](../apps/mobile/eas.json) prepara `preview` (APK para distribuição interna) e `production` (AAB), fixando Node 24.17.0 e pnpm 11.8.0 conforme o workspace ([opções oficiais do EAS](https://docs.expo.dev/eas/json/)). `app.config.ts` exige origem HTTPS quando `EAS_BUILD=true`; não admite a URL do emulador como endpoint do APK. Referência: [APK com EAS](https://docs.expo.dev/build-reference/apk/).

Após aprovação dos serviços e do consumo de cotas:

1. Instalar EAS CLI conforme documentação Expo e registrar a versão usada na release. Na pasta `apps/mobile`, executar `eas login` e `eas build:configure`; revisar o diff. O identificador atual `com.portfolio.barbearia` precisa ser confirmado como identificador definitivo. Não inventar `projectId`: o vínculo será gerado pela conta real.
2. No ambiente EAS `preview`, configurar `EXPO_PUBLIC_API_URL` com a origem HTTPS real da API. É uma variável pública. Revisar permissões, nome, versão e chave de assinatura antes de aceitar a geração/armazenamento da keystore.
3. Na pasta `apps/mobile`, executar `eas build --platform android --profile preview`. Só após sucesso registrar revisão, versão CLI, ID real do build, hash do arquivo e link real. Instalar o APK em aparelho e testar navegação, teclado, fontes ampliadas, TalkBack, SecureStore, expiração de sessão e perda de conexão.
4. AAB usa `--profile production`; publicação em loja não foi executada nem contratada. APK de distribuição interna não equivale a aprovação na Play Store. Não há preparação/validação de iOS nesta entrega.

## Testes de fumaça antes de divulgar links

- `/health` responde; `/demo/status` retorna `readOnly: true`; consultas de catálogo realmente acessam o banco.
- Gestor fictício entra no painel e cliente fictício entra no app; perfil errado não obtém acesso de gestor; cliente não consulta reserva alheia.
- Tentativas de alterar serviço, expediente, reserva, perfil, cadastro e senha retornam `403 DEMO_READ_ONLY` sem efeito; login/refresh/logout continuam funcionando.
- Histórico fictício é acessível só ao dono/gestor. O painel informa modo somente leitura e a ação bloqueada não aparece como sessão expirada.
- HTTPS, cookies Secure/HttpOnly/SameSite, Origin/CSRF, CORS e SSR funcionam pelos domínios reais; nenhuma credencial aparece em bundle/log.
- APK instalado se conecta à API real. Inspecionar painel em tela pequena, teclado, foco e contraste; app com leitor de tela e fontes grandes.
- Executar a restauração por rotação de banco de [demo.md](demo.md) e registrar evidência. Divulgar somente links/artefatos verificados. Até lá, README continua indicando execução local.
