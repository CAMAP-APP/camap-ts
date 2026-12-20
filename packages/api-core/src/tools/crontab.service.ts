import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import axios from 'axios';

export type HaxeCronPeriod = 'minute' | 'hour' | 'daily';

/**
 * Calls crons on haxe/neko app
 *
 * * * * * * cd /var/vhosts/appcamap/app.camap.net/www/ && /usr/local/bin/neko index.n cron/minute >> /dev/null 2>&1
 0 * * * * cd /var/vhosts/appcamap/app.camap.net/www/ && /usr/local/bin/neko index.n cron/hour >> /dev/null 2>&1
15 0 * * * cd /var/vhosts/appcamap/app.camap.net/www/ && /usr/local/bin/neko index.n cron/daily >> /dev/null 2>&1
 *
 * The hourly cron is called by DefaultOrdersCron, right after the default orders.
 */
@Injectable()
export class CrontabService {
  /**
   * The haxe crons are triggered only by the instance with HX_TRIGGER_CRONS set
   */
  static shouldTriggerHaxeCrons(): boolean {
    return !!process.env.HX_TRIGGER_CRONS;
  }

  @Cron(CronExpression.EVERY_MINUTE)
  minutely() {
    if (!CrontabService.shouldTriggerHaxeCrons()) return;
    return this.callHaxeCron('minute');
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  daily() {
    if (!CrontabService.shouldTriggerHaxeCrons()) return;
    return this.callHaxeCron('daily');
  }

  /**
   * Calls a haxe cron. Errors are logged, never thrown.
   */
  async callHaxeCron(period: HaxeCronPeriod): Promise<void> {
    const url = `${this.getCamapHaxeUrl()}/cron/${period}`;
    console.log(`CrontabService : calling  ${url}`);
    try {
      const res = await axios.get(url);
      console.log('CrontabService Ok : ' + res.statusText);
    } catch (error) {
      console.log('CrontabService Error : ' + (error instanceof Error ? error.message : String(error)));
    }
  }

  getCamapHaxeUrl(): string {
    // To test it locally use your local IP address
    // return 'http://192.168.0.1';
    return process.env.CAMAP_LOCAL_HOST;
  }
}
