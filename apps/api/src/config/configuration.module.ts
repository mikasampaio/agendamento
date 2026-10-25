import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateConfiguration } from './configuration';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      skipProcessEnv: true,
      validate: validateConfiguration,
    }),
  ],
  exports: [ConfigModule],
})
export class ConfigurationModule {}
