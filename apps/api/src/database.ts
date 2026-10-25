import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import type { Configuration } from './config/configuration';
import { PrismaClient } from './generated/prisma/client';

@Injectable()
export class Database extends PrismaClient implements OnModuleDestroy {
  constructor(config: ConfigService<Configuration, true>) {
    super({
      adapter: new PrismaPg({
        connectionString: config.getOrThrow('database', { infer: true }).url,
      }),
    });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
