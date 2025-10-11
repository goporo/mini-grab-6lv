import { Controller, Get, Header } from '@nestjs/common';
import * as client from 'prom-client';
import { Public } from 'src/common/decorators/public.decorator';

@Public()
@Controller('metrics')
export class MetricsController {
  @Get()
  @Header('Content-Type', client.register.contentType)
  async getMetrics(): Promise<string> {
    return await client.register.metrics();
  }
}
