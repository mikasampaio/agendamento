import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Configuration } from '../config/configuration';
import { DemoStatusApi } from './http/demo.openapi';

@Controller('demo')
export class DemoController {
  constructor(private readonly config: ConfigService<Configuration, true>) {}

  @Get('status')
  @DemoStatusApi()
  status() {
    return { readOnly: this.config.get('app', { infer: true }).demoMode };
  }
}
