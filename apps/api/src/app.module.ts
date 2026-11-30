import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AppointmentsModule } from './appointments/appointments.module';
import { AuthModule } from './auth/auth.module';
import { AvailabilityModule } from './availability/availability.module';
import { CatalogModule } from './catalog/catalog.module';
import { ClientsModule } from './clients/clients.module';
import { ConfigurationModule } from './config/configuration.module';
import { DemoController } from './demo/demo.controller';
import { DemoGuard } from './demo/demo.guard';
import { HealthApi } from './http/health.openapi';

@Controller('health')
class HealthController {
  @Get()
  @HealthApi()
  getHealth() {
    return { status: 'ok' };
  }
}
@Module({
  imports: [
    ConfigurationModule,
    AuthModule,
    CatalogModule,
    AvailabilityModule,
    AppointmentsModule,
    ClientsModule,
  ],
  controllers: [HealthController, DemoController],
  providers: [{ provide: APP_GUARD, useClass: DemoGuard }],
})
export class AppModule {}
