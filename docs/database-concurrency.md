# Prisma, locks e o SQL do projeto

A API usa **Prisma ORM** para consultar e alterar os dados. Chamadas como `tx.reservation.create`, `findMany`, `update` e `count` são traduzidas em SQL pelo Prisma. Não é necessário escrever SQL para o CRUD comum.

Há duas áreas com SQL explícito em runtime: [locks de linhas](../apps/api/src/database-locks.ts) e [contador de rate limiting](../apps/api/src/rate-limit/postgres-throttler.storage.ts). As migrações também contêm SQL, incluindo constraints específicas do PostgreSQL.

## O problema de duas confirmações ao mesmo tempo

Imagine que duas pessoas consultaram o horário das 14h e ambas o viram disponível. Se as duas confirmarem ao mesmo tempo, apenas consultar novamente e depois inserir não basta: ambas poderiam consultar antes de a outra inserir.

A implementação combina três proteções, com funções diferentes:

| Proteção                             | O que faz                                                                                       |
| ------------------------------------ | ----------------------------------------------------------------------------------------------- |
| Transação Prisma (`db.$transaction`) | Agrupa reserva, evento e idempotência: ou todos são persistidos, ou nenhum deles                |
| Lock da linha (`FOR UPDATE`)         | Faz operações que precisam do mesmo cliente/profissional aguardarem sua vez durante a transação |
| Constraint de exclusão PostgreSQL    | Rejeita intervalos sobrepostos no banco, como garantia final                                    |

Uma transação sozinha, no isolamento padrão usado nesses fluxos, não garante que duas operações deixem de observar o mesmo horário livre. E um lock não é uma reserva temporária de um slot para quem está apenas navegando no app.

## Como os serviços usam os locks

O [DatabaseLocks](../apps/api/src/database-locks.ts) é um provider do Nest, registrado e exportado pelo [DatabaseModule](../apps/api/src/database.module.ts). Ele concentra somente as consultas de bloqueio, sem abrir outra conexão ou transação.

Exemplo simplificado do fluxo de criação, dentro do serviço:

```ts
await this.db.$transaction(async (tx) => {
  const clientExists = await this.locks.lockClient(tx, clientId);

  if (!clientExists) {
    throw new NotFoundException('Cliente não encontrado.');
  }

  const professionalExists = await this.locks.lockProfessional(tx, professionalId);

  if (!professionalExists) {
    throw new NotFoundException('Profissional não encontrado.');
  }

  // Revalidar disponibilidade e persistir com o mesmo tx.
});
```

Na criação manual, o gestor também é bloqueado antes do cliente, para serializar suas tentativas idempotentes. O exemplo acima mostra apenas a parte cliente/profissional; o fluxo completo está em [AppointmentsService](../apps/api/src/appointments/appointments.service.ts).

### Os três métodos

- `lockUser(tx, userId)`: bloqueia um usuário existente. Usado para coordenar tentativas do autor, criação de sessão e recuperação de senha.
- `lockClient(tx, clientId)`: bloqueia o usuário somente se ele tiver papel `CLIENT`. Usado na validação da conta selecionada ao criar uma reserva.
- `lockProfessional(tx, professionalId)`: bloqueia um profissional existente. Compartilhado por agenda, expediente e edição das habilitações.

Todos retornam um booleano indicando se a consulta encontrou a linha. `false` não cria nem bloqueia uma linha inexistente. O serviço decide a resposta apropriada; o provider não contém mensagens HTTP ou regras de disponibilidade. Bloquear uma linha também não autentica o usuário nem concede permissão para agir sobre ela.

### O que significa `FOR UPDATE`

Dentro do provider, o comando tem esta forma:

```sql
SELECT id FROM "Professional" WHERE id = ... FOR UPDATE
```

A transação passa a manter um lock daquela linha. Outra transação que tentar adquirir um lock incompatível ou alterar a mesma linha precisa aguardar. Consultas comuns de leitura podem continuar; não estamos bloqueando a tabela inteira.

O PostgreSQL libera o lock ao concluir a transação, tanto em sucesso (`commit`) quanto em falha (`rollback`). Não existe um método de desbloqueio manual no serviço.

As consultas usam os templates parametrizados de `$queryRaw`: o ID é enviado como parâmetro. Não há concatenação de entradas em strings SQL nem uso de `$queryRawUnsafe`.

### Ordem e transação importam

Os fluxos mantêm a ordem **autor → cliente, quando houver → profissional**. Quando o autor já é o cliente, não há outra identidade a acrescentar; a criação conserva a validação explícita do papel CLIENT. Autenticação/recuperação bloqueiam o usuário; configuração e catálogo bloqueiam o profissional, conforme suas necessidades.

Não mova essas chamadas para fora de `db.$transaction` nem substitua `tx` pelo cliente raiz `db`. O lock precisa permanecer ativo durante as leituras de validação e as escritas. Também não inverta a ordem entre cliente e profissional em um novo fluxo: ordens conflitantes podem fazer transações aguardarem uma à outra (deadlock).

Os locks de usuário na autenticação têm outra finalidade concreta: impedir que uma senha verificada antes de um reset crie uma sessão sem revalidar as credenciais após a troca. O mesmo mecanismo é compartilhado, mas a regra continua no serviço de autenticação.

## Por que ainda há SQL nas migrações?

Migração é o histórico de alterações da estrutura do banco. Prisma Migrate pode gerar SQL a partir do `schema.prisma`; encontrar um arquivo `.sql` não significa que todas as consultas da aplicação são manuais.

Neste projeto, a [migração de agendamentos](../apps/api/prisma/migrations/202610250004_appointments/migration.sql) também define constraints de exclusão com `btree_gist`. Elas expressam que os intervalos de um profissional ou cliente cadastrado não podem se sobrepor. `CANCELLED` não ocupa horário; conclusão/falta preservam a ocupação prevista.

O intervalo é `[início, fim)`: inclui o início e exclui o fim. Assim, 14h–14h30 e 14h30–15h podem ser consecutivos. A constraint continua protegendo o banco caso outro caminho de escrita deixe de aplicar a validação esperada.

Migrações já aplicadas não são editadas para “esconder SQL”: isso altera seu histórico/checksum. Uma mudança de estrutura deve ter uma nova migração versionada.

## Por que o rate limiting mantém SQL?

O [storage PostgreSQL](../apps/api/src/rate-limit/postgres-throttler.storage.ts) atualiza contagem e prazo em uma única operação `INSERT ... ON CONFLICT`. Ela começa uma janela, incrementa uma janela ativa ou preserva um bloqueio existente. O relógio utilizado é o do banco.

Trocar esse comando por “consultar contador e depois atualizar” sem coordenação pode perder incrementos sob concorrência. O SQL fica nesse arquivo, com comentários por etapa; o restante da aplicação usa `ThrottlerModule`, guards e decorators oficiais. A limpeza de janelas expiradas também usa o relógio do PostgreSQL.

## Como verificar a decisão

```bash
pnpm check
pnpm test:integration
pnpm build
```

A integração exige PostgreSQL e Mailpit locais configurados e migrações aplicadas. Os testes HTTP usam a API compilada e disparam requisições simultâneas para verificar conflitos, idempotência, transições e rate limiting. Mocks não comprovam os locks ou as constraints do PostgreSQL.

A concentração dos locks reduz repetição e melhora a leitura; não elimina o SQL ou a necessidade de compreender a garantia do banco. Mantivemos Prisma, a ordem de aquisição e os filtros existentes. Não houve mudança de isolamento para `Serializable`, adição de retries ou adoção de um segundo ORM.
