import { Logger } from '@nestjs/common';
import { BalancesCheckCron } from './balances-check.cron';
import { BalancesCheckService } from './services/balances-check.service';

describe('BalancesCheckCron', () => {
  const run = jest.fn();
  const cron = new BalancesCheckCron({ run } as unknown as BalancesCheckService);
  const previousValue = process.env.HX_TRIGGER_CRONS;

  beforeEach(() => run.mockReset());
  afterEach(() => {
    if (previousValue === undefined) delete process.env.HX_TRIGGER_CRONS;
    else process.env.HX_TRIGGER_CRONS = previousValue;
  });

  it('runs only on the instance that triggers the crons', async () => {
    delete process.env.HX_TRIGGER_CRONS;
    await cron.nightly();
    expect(run).not.toHaveBeenCalled();

    process.env.HX_TRIGGER_CRONS = '1';
    await cron.nightly();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('logs the errors', async () => {
    process.env.HX_TRIGGER_CRONS = '1';
    const logError = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    run.mockRejectedValueOnce(new Error('database down'));
    await expect(cron.nightly()).resolves.toBeUndefined();
    expect(logError).toHaveBeenCalledWith(expect.stringContaining('database down'));
  });
});
