# Collection Postman — Barbearia

Arquivos para importar pelo botão **Import** do Postman:

- `Barbearia.postman_collection.json`: collection v2.1 com 35 requisições e testes de resposta.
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

1. **00 — Saúde:** disponibilidade do processo da API.
2. **01 — Cliente (Bearer):** cadastro, login, perfil, edição, renovação, rejeição de acesso antigo, permissões e logout. Login/refresh salvam os tokens automaticamente no ambiente selecionado.
3. **02 — Reutilização de refresh:** cria sessão própria, rotaciona e tenta reutilizar o token anterior. Esse replay deve revogar a sessão de teste.
4. **03 — Gestor (cookies):** rejeita cliente/origem ausente, entra com o gestor, verifica perfil/gestão, renova e sai.
5. **04 — Recuperação via Mailpit:** por padrão é ignorada. Com `run_recovery=true`, solicita recuperação, lê o e-mail SMTP local, usa o código uma vez, testa a rejeição do código reutilizado e confirma a revogação da sessão antiga. Faz login com a nova senha e encerra a sessão ao final.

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

Execução com Postman CLI 1.76.0, API e Mailpit reais: **35 requisições e 55 asserções, sem falhas**, incluindo a recuperação de senha. Não houve publicação dos resultados no Postman.
