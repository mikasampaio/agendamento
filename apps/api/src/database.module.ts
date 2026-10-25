import { Module } from '@nestjs/common';
import { ConfigurationModule } from './config/configuration.module';
import { Database } from './database';

@Module({ imports: [ConfigurationModule], providers: [Database], exports: [Database] })
export class DatabaseModule {}
