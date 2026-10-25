import type { ThrottlerStorage } from '@nestjs/throttler';
import { Database } from '../database';

type Counter = { count: number; remaining: number };

// Implements the package storage contract; guards/decorators own HTTP enforcement.
export class PostgresThrottlerStorage implements ThrottlerStorage {
  private nextCleanup = 0;
  constructor(private readonly db: Database) {}

  async increment(key: string, ttl: number, limit: number, blockDuration: number) {
    // Memory is used only to schedule housekeeping, never to count or enforce requests.
    if (Date.now() >= this.nextCleanup) {
      this.nextCleanup = Date.now() + 60_000;
      await this.db
        .$executeRaw`DELETE FROM "RateBucket" WHERE "expiresAt" <= statement_timestamp()`;
    }
    // One atomic upsert serializes competing requests, including requests from other processes.
    // expiresAt is the window end while active, or the block end once count > limit.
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
