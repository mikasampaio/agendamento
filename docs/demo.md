# Demonstração fictícia e restauração

## Dois modos de avaliação

**Local completo:** seguir README, `DEMO_MODE=false`, seed local e cadastro de clientes no app. O gestor local pode configurar e operar a agenda; essas credenciais públicas não devem ser expostas em uma instalação com escrita na internet. Não usar pessoas ou contatos reais.

**Demo pública preparada:** `DEMO_MODE=true`, banco dedicado e contas abaixo. Somente consultas, login, refresh e logout. Cadastro, edição de perfil, recuperação/troca de senha, catálogo, agenda e qualquer outra escrita HTTP são bloqueados com `403` e código `DEMO_READ_ONLY`. Inclui gestor. O guard é global; os guards de sessão, papel, propriedade e Origin continuam ativos. Não existe endpoint de reset ou bypass por cabeçalho. `/demo/status` é público e revela apenas o modo.

| Perfil        | E-mail fictício               | Senha pública fictícia | Permissão na demo                                                      |
| ------------- | ----------------------------- | ---------------------- | ---------------------------------------------------------------------- |
| Gestor        | `gestor.demo@barbearia.test`  | `Portfolio-demo-2026!` | Consultar gestão, agenda, detalhes e histórico                         |
| Cliente       | `cliente.demo@barbearia.test` | `Portfolio-demo-2026!` | Consultar catálogo e próprias reservas                                 |
| Outro cliente | `outro.demo@barbearia.test`   | `Portfolio-demo-2026!` | Consultar catálogo e própria lista vazia; não vê a reserva do primeiro |

Não são contas de usuários reais nem segredos. Não reutilizar essas senhas em outro contexto. O seed cria catálogo fictício e uma reserva histórica cancelada em 05/01/2026 para o primeiro cliente, com eventos explicitamente identificados como fixtures. Ela não ocupa a disponibilidade futura. Para vê-la, abrir histórico do app ou filtrar essa data no painel. Os instantes dos fixtures não são evidência de utilização real.

## Preparar uma base dedicada

Criar **uma base nova e vazia** chamada `agendamento_demo` ou `agendamento_demo_<identificador>` (minúsculas/números/underscore), com PostgreSQL 17. Não renomear ou apagar a base local/real. O nome obrigatório é uma barreira adicional contra engano, não uma autorização para usar dados reais.

Fornecer `DATABASE_URL` privada dessa nova base e `DEMO_MODE=true` ao processo. Em ambiente de produção, fornecer também todas as variáveis do template de produção. Na raiz:

```bash
pnpm db:validate
pnpm db:migrate
pnpm demo:seed
# Repetir é seguro: não redefine senhas, não promove papéis nem duplica a reserva/eventos.
pnpm demo:seed
```

Variáveis exportadas têm precedência sobre `.env`. Reiniciar API com a mesma base e modo. App/painel não escolhem permissões por variável pública. A API recusa `DEMO_MODE=true` se o nome do banco não corresponder ao prefixo dedicado; o seed público recusa modo desligado, inclusive em desenvolvimento. Não alterar esse controle para usar uma base existente.

O seed preserva registros existentes, edições, desativações e senhas. Não é ferramenta para corrigir uma base alterada. Se uma conta tiver papel diferente do esperado, falha sem promovê-la. O seed local continua proibido em produção.

## Restaurar sem apagar dados

A demo não oferece escritas de negócio ao visitante; somente sessões e contadores de rate limiting mudam durante o uso. Mesmo assim, para renovar dados, recuperar credenciais, atualizar fixtures ou responder a uma configuração incorreta:

1. Suspender divulgação/acesso à API da demo. Preservar snapshot privado da base anterior para análise, se necessário; não publicar tokens/hashes/backups.
2. Criar outra base **vazia** `agendamento_demo_<novo_identificador>`, separada da anterior. Instalar a revisão escolhida, aplicar `pnpm db:migrate` e `pnpm demo:seed` com a conexão da **nova base** e `DEMO_MODE=true`.
3. Validar login com cada papel, histórico fictício, lista vazia do segundo cliente e bloqueio de escritas. Verificar `/demo/status`.
4. Trocar `DATABASE_URL` da API para a nova base e reiniciar todas as instâncias. As sessões anteriores deixam de ser válidas. Não mudar o app/painel se a origem HTTPS não mudou. Se mudou, seguir rebuild/configuração do guia de deploy.
5. Repetir testes de fumaça. Só reabrir acesso após confirmar que está somente leitura. Se falhar, manter indisponível e investigar; não ligar escrita para resolver.

Esse procedimento rotaciona a base, sem `DROP`, `TRUNCATE`, `migrate reset`, `db push` ou exclusão de volumes. A base antiga fica preservada; retenção, custos e eventual remoção são decisões do responsável, fora deste procedimento. Guardar conexões antigas apenas em armazenamento privado, nunca em README/CI. A restauração remota depende de conta/provedor; não foi executada em nuvem nesta entrega.
