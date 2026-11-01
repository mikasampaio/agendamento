import { Module } from '@nestjs/common';
import { ConfigurationModule } from './config/configuration.module';
import { Database } from './database';
import { DatabaseLocks } from './database-locks';

@Module({
  imports: [ConfigurationModule],
  providers: [Database, DatabaseLocks],
  exports: [Database, DatabaseLocks],
})
export class DatabaseModule {}
