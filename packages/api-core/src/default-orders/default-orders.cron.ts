import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CrontabService } from '../tools/crontab.service';
import { DefaultOrdersService } from './services/default-orders.service';

/**
 * Hourly cron: applies the default orders, then calls the camap-hx hourly cron,
 * which sends the digests and the orders lists to the vendors (they must include the default orders).
 */
@Injectable()
export class DefaultOrdersCron {
  private readonly logger = new Logger(DefaultOrdersCron.name);

  constructor(
    private readonly defaultOrdersService: DefaultOrdersService,
    private readonly crontabService: CrontabService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async hourly(): Promise<void> {
    if (!CrontabService.shouldTriggerHaxeCrons()) return;
    try {
      await this.defaultOrdersService.run(new Date());
    } catch (error) {
      // the haxe hourly cron must run anyway
      this.logger.error(`Default orders failed: ${error instanceof Error ? error.stack : String(error)}`);
    }
    await this.crontabService.callHaxeCron('hour');
  }
}
