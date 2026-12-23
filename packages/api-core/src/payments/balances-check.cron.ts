import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CrontabService } from '../tools/crontab.service';
import { BalancesCheckService } from './services/balances-check.service';

/** Nightly cron: fixes the balances left wrong by camap-hx. Runs on a single instance, like the haxe crons. */
@Injectable()
export class BalancesCheckCron {
  private readonly logger = new Logger(BalancesCheckCron.name);

  constructor(private readonly balancesCheckService: BalancesCheckService) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async nightly(): Promise<void> {
    if (!CrontabService.shouldTriggerHaxeCrons()) return;
    try {
      await this.balancesCheckService.run(new Date());
    } catch (error) {
      this.logger.error(`Balances check failed: ${error instanceof Error ? error.stack : String(error)}`);
    }
  }
}
