import { Injectable } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';

@Injectable()
export class MetricsService {
  constructor(private logger: PinoLogger) {}

  private counters: Record<string, number> = {};

  increment(metric: string) {
    if (!this.counters[metric]) this.counters[metric] = 0;
    this.counters[metric]++;
    // this.logger.info(
    //   { metric, value: this.counters[metric] },
    //   'metric incrementedd',
    // );
  }

  getAll() {
    return this.counters;
  }
}
