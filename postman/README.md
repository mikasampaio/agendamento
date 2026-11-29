# Collection Postman — Barbearia

Arquivos para importar pelo botão **Import** do Postman:

- `Barbearia.postman_collection.json`: collection v2.1 com 43 requisições executáveis, testes de resposta e 9 exemplos de erros alternativos.
- `Barbearia-openapi.postman_collection.json`: collection gerada de `docs/openapi.json` (63 requisições) para exploração — sem testes nem cenários automatizados. Agrupada por público: **Público** (diagnóstico, cadastro/login, catálogo, disponibilidade), **Cliente** (conta e agendamentos, Bearer `{{access_token}}`) e **Gestor** (sessão, catálogo, disponibilidade, unidades e agenda, por cookie). Nomes em PT, descrições por rota, header `Origin` nas escritas da gestão, `Idempotency-Key` onde exigido e corpos de exemplo do schema. Regerar após mudar o contrato:

  ```bash
  pnpm docs:openapi
  node postman/build-collection.mjs
  ```

  Para autenticar: rode **Login do cliente (app)** e copie o `accessToken` da resposta para a variável `access_token`; para a gestão, rode **Login do gestor (painel)** e mantenha o Cookie Jar ligado.

- `Barbearia.local.postman_environment.json`: ambiente local, com credenciais exclusivamente fictícias e campos de tokens vazios.

## Preparação

Siga a instalação do README da raiz e inicie a infraestrutura e a API:

```bash
pnpm db:up
pnpm db:migrate
pnpm db:seed
pnpm dev:api
```

Importe os dois arquivos e selecione o ambiente **Barbearia — Local**. Confira:

| Variável                     | Padrão                  | Uso                                                                  |
| ---------------------------- | ----------------------- | -------------------------------------------------------------------- |
| `base_url`                   | `http://localhost:3001` | API, sem barra final                                                 |
| `web_origin`                 | `http://localhost:3000` | Deve ser idêntica a `WEB_ORIGIN` da API                              |
| `mailpit_url`                | `http://127.0.0.1:8025` | Interface HTTP do Mailpit, não a porta SMTP                          |
| `auto_generate_client_email` | `true`                  | Gera um novo cliente fictício em cada envio do cadastro              |
| `run_recovery`               | `false`                 | Habilita a pasta opcional de recuperação quando definido como `true` |

Neste computador a interface do Mailpit foi configurada na porta **8026**, pois 8025 já estava ocupada. Ajuste `mailpit_url` para `http://127.0.0.1:8026` se mantiver essa configuração.

O gestor do seed usa `gestor@barbearia.test` / `Gestor-local-2026!`. Não há criação de gestor na collection.

## Executar no Postman

Use **Run collection**, com uma iteração e as pastas na ordem. Os testes que esperam 400/401/403 devem passar quando a API rejeitar a operação.

1. **00 — Diagnóstico da API:** verifica se o processo da API está disponível.
2. **01 — Cliente: rotas de conta, perfil e sessão:** cadastro, login, perfil, edição, renovação, autorização e logout. Respostas alternativas ficam anexadas como exemplos na respectiva rota.
3. **02 — Cenário automatizado: replay de refresh token:** cria uma sessão isolada, rotaciona o token e tenta reutilizar o anterior. Esse caso permanece executável porque depende de mudança real de estado.
4. **03 — Gestor: rotas de sessão e autorização:** autentica o gestor, verifica a autorização, renova a sessão e encerra o acesso. Rejeições de cliente, Origin e sessão encerrada ficam como exemplos.
5. **04 — Cenário automatizado: recuperação de senha com Mailpit:** por padrão é ignorado. Com `run_recovery=true`, solicita a recuperação, lê o e-mail SMTP local, usa o token uma vez e testa a rejeição de reutilização.
6. **05 — Cenário automatizado: ciclo de vida do catálogo:** cria e atualiza dados pela gestão, verifica as projeções públicas, testa a habilitação do profissional e desativa os registros preservando o histórico.

O Postman já exibe o método HTTP ao lado da requisição, portanto o nome contém somente a intenção, como **Cadastrar uma conta de cliente**. Abra **Examples** dentro da requisição para consultar as variações documentadas sem duplicar a rota na árvore.

Exemplos são documentação estática: eles mostram a variação do corpo, status e resposta, mas não executam a regra. Por isso replay de token, recuperação de senha e ativação/desativação do catálogo continuam como cenários automatizados separados.

A pasta 04 depende do cliente criado na pasta 01. Ela muda **a senha dessa conta fictícia**, não a do gestor. Não utilize esse fluxo automatizado com contas reais.

O Cookie Jar deve ficar **habilitado na pasta do gestor**. As requisições Bearer e Mailpit têm cookies desativados para evitar mistura de sessões ou envio dos cookies da API à caixa de e-mail. Não configure Bearer manualmente na pasta do gestor: ela já usa `No Auth` e autentica por cookies.

Para enviar requisições individualmente, execute antes as dependências indicadas: cadastro/login para o cliente; login web para o gestor; solicitação/leitura do e-mail antes do reset. Os testes de replay e logout encerram sessões propositalmente; faça novo login para continuar.

`auto_generate_client_email=true` também redefine `client_password` para a senha fictícia inicial no cadastro. A recuperação atualiza essa variável com `new_client_password` após sucesso. Se preferir testar uma conta local preexistente, desabilite a geração e use as requisições de login/perfil, sem repetir o cadastro da conta existente.

## Executar com o Postman CLI

Com a API e a infraestrutura já disponíveis, na raiz do repositório:

```bash
postman collection run postman/Barbearia.postman_collection.json \
  -e postman/Barbearia.local.postman_environment.json \
  --no-report-events
```

Para incluir a recuperação e usar a porta alternativa deste ambiente:

```bash
postman collection run postman/Barbearia.postman_collection.json \
  -e postman/Barbearia.local.postman_environment.json \
  --env-var run_recovery=true \
  --env-var mailpit_url=http://127.0.0.1:8026 \
  --no-report-events
```

Os arquivos são locais; não é necessário executar `postman login` para esses testes. O CLI pode exibir um aviso de ausência de credenciais para publicação, mesmo após a execução local bem-sucedida. Não são usados mocks ou workspace remoto. `--no-report-events` desabilita o envio de eventos de execução. Nenhum relatório com corpos/tokens é versionado.

## Efeitos e limites

- O cadastro cria contas fictícias persistidas no banco; a collection não apaga contas ou dados automaticamente.
- Não exporte/commite o ambiente com tokens ou credenciais preenchidos após testar. Os arquivos fornecidos contêm somente senhas demonstrativas e nenhum token válido.
- Recuperação usa SMTP real capturado no **Mailpit local**. Isso não representa entrega externa nem integração validada de produção.
- Limites reais de tentativas continuam ativos: cada execução faz dois pedidos de cadastro (um válido e um rejeitado), além dos logins. Repetir a collection muitas vezes pode retornar 429; aguarde a janela de limite em vez de contornar a proteção.
- Revogação e replay são verificados sem aguardar o relógio. A collection não acelera expiração nem altera o banco para simular prazos; esses cenários permanecem na suíte de integração do projeto.

## Validação

Execução padrão com Postman CLI 1.76.0 e API/PostgreSQL reais: **34 requisições e 53 asserções, sem falhas**. A collection contém 43 requisições; as 9 do cenário opcional de recuperação ficam desabilitadas sem `run_recovery=true` e Mailpit disponível. Não houve publicação dos resultados no Postman.

## Catálogo e profissionais

A pasta **05 — Cenário automatizado: ciclo de vida do catálogo** funciona de forma independente: faz login do gestor, cria um serviço e um profissional fictícios, verifica a atualização pública, retira/reabilita o vínculo e desativa os dois registros. Ao terminar, ambos permanecem no banco como inativos; repetições criam novos registros de teste. Campos de IDs no ambiente começam vazios. Não use essa pasta para editar os registros demonstrativos do seed. Edição de estabelecimento e negação de acesso para cliente em todas as rotas são cobertas pela suíte HTTP `pnpm test:integration`.

Na execução padrão, a pasta 05 completou **17 requisições e 21 asserções, sem falhas**. Os dois registros criados foram desativados ao terminar e continuam preservados no banco.
