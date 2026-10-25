import { Controller, Get, Module } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { AppointmentsModule } from './appointments/appointments.module';
import { AuthModule } from './auth/auth.module';
import { AvailabilityModule } from './availability/availability.module';
import { CatalogModule } from './catalog/catalog.module';
import { ConfigurationModule } from './config/configuration.module';

@Controller('health')
class HealthController {
  @Get()
  @ApiOkResponse({
    schema: {
      type: 'object',
      properties: { status: { type: 'string', enum: ['ok'] } },
      required: ['status'],
    },
  })
  getHealth() {
    return { status: 'ok' };
  }
}
@Module({
  imports: [ConfigurationModule, AuthModule, CatalogModule, AvailabilityModule, AppointmentsModule],
  controllers: [HealthController],
})
export class AppModule {}
