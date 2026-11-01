import type { ThrottlerStorage } from '@nestjs/throttler';
import { Database } from '../database';

type Counter = { count: number; remaining: number };

// Implementa o storage oficial do Throttler; guards/decorators aplicam o limite HTTP.
export class PostgresThrottlerStorage implements ThrottlerStorage {
  private nextCleanup = 0;

  constructor(private readonly db: Database) {}

  async increment(key: string, ttl: number, limit: number, blockDuration: number) {
    // A memória agenda apenas a limpeza. A contagem e o bloqueio ficam no banco.
    if (Date.now() >= this.nextCleanup) {
      this.nextCleanup = Date.now() + 60_000;

      // Usa o relógio do PostgreSQL, assim como a contagem abaixo.
      await this.db
        .$executeRaw`DELETE FROM "RateBucket" WHERE "expiresAt" <= statement_timestamp()`;
    }

    // Uma única operação insere ou atualiza o contador, inclusive entre processos:
    // 1. Janela expirada: começa outra com contagem 1.
    // 2. Já bloqueado: preserva contagem/prazo, sem prolongar o bloqueio.
    // 3. Janela ativa: incrementa e, ao ultrapassar o limite, define o bloqueio.
    // expiresAt representa o fim da janela ou, quando bloqueado, o fim do bloqueio.
    const [counter] = await this.db.$queryRaw<Counter[]>`
      INSERT INTO "RateBucket" ("key", "count", "expiresAt")
      VALUES (${key}, 1, statement_timestamp() + ${ttl}::double precision * interval '1 millisecond')
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE
          WHEN "RateBucket"."expiresAt" <= statement_timestamp() THEN 1
          WHEN "RateBucket"."count" > ${limit} THEN "RateBucket"."count"
          ELSE "RateBucket"."count" + 1
        END,
        "expiresAt" = CASE
          WHEN "RateBucket"."expiresAt" <= statement_timestamp()
            THEN statement_timestamp() + ${ttl}::double precision * interval '1 millisecond'
          WHEN "RateBucket"."count" > ${limit} THEN "RateBucket"."expiresAt"
          WHEN "RateBucket"."count" = ${limit}
            THEN statement_timestamp() + ${blockDuration}::double precision * interval '1 millisecond'
          ELSE "RateBucket"."expiresAt"
        END
      RETURNING "count", GREATEST(1, CEIL(EXTRACT(EPOCH FROM ("expiresAt" - statement_timestamp()))))::int AS "remaining"
    `;

    const isBlocked = counter.count > limit;

    return {
      totalHits: counter.count,
      timeToExpire: counter.remaining,
      isBlocked,
      timeToBlockExpire: isBlocked ? counter.remaining : 0,
    };
  }
}
