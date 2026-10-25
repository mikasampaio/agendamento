import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { ConfigurationModule } from '../config/configuration.module';
import { Database } from '../database';
import { DatabaseModule } from '../database.module';
import { createThrottlerOptions } from '../rate-limit/throttler.config';
import { AuthController, ManagementController, ManagerGuard } from './auth.controller';
import { AuthService } from './auth.service';
import { SessionCookies } from './http/session-cookies';
import { Mail } from './mail';
import { PasswordRecoveryService } from './password-recovery.service';
import { SessionsService } from './sessions.service';

@Module({
  imports: [
    ConfigurationModule,
    DatabaseModule,
    ThrottlerModule.forRootAsync({
      imports: [DatabaseModule],
      inject: [Database],
      useFactory: createThrottlerOptions,
    }),
  ],
  exports: [ManagerGuard, SessionsService],
  controllers: [AuthController, ManagementController],
  providers: [
    AuthService,
    SessionsService,
    PasswordRecoveryService,
    Mail,
    ManagerGuard,
    SessionCookies,
  ],
})
export class AuthModule {}
