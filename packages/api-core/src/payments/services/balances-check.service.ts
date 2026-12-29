import { forwardRef, Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { CsaSubscriptionsService } from '../../groups/services/csa-subscriptions.service';
import { OperationType } from '../OperationType';
import { BALANCE_TOLERANCE, PaymentsService, WrongBalance } from './payments.service';
import { SubscriptionSharesService } from './subscription-shares.service';

export interface BalancesCheckSummary {
  /** subscription total operations fixed */
  totals: number;
  /** member balances fixed */
  balances: number;
  errors: number;
}

/** Below one cent and a half, the difference comes from the rounding of the orders */
const TOTAL_TOLERANCE = 0.015;

/**
 * Fixes the stored amounts that do not match the orders and the operations any more:
 * - the total operation of the subscriptions, for the running catalogs only (the amounts due of the past are left as is);
 * - the balance of the members, which also changes when the accounts of a catalog get closed some time after its end.
 * camap-hx still writes orders and operations: this is the safety net until they are all handled here.
 */
@Injectable()
export class BalancesCheckService {
  private readonly logger = new Logger(BalancesCheckService.name);

  constructor(
    @InjectRepository(CsaSubscriptionEntity)
    private readonly subscriptionsRepo: Repository<CsaSubscriptionEntity>,
    @Inject(forwardRef(() => CsaSubscriptionsService))
    private readonly csaSubscriptionsService: CsaSubscriptionsService,
    private readonly paymentsService: PaymentsService,
    private readonly subscriptionSharesService: SubscriptionSharesService,
  ) {}

  async run(now: Date): Promise<BalancesCheckSummary> {
    const summary: BalancesCheckSummary = { totals: 0, balances: 0, errors: 0 };

    const wrongTotals = [...(await this.findWrongTotals(now)), ...(await this.findWrongSplitTotals(now))];
    for (const { id } of wrongTotals) {
      const isFixed = await this.fix(`subscription ${id}: total operation`, async () => {
        const subscription = await this.subscriptionsRepo.findOne(id);
        // deleted in the meantime
        if (subscription) await this.csaSubscriptionsService.createOrUpdateTotalOperation(subscription);
      });
      if (isFixed) summary.totals++;
      else summary.errors++;
    }

    // after the totals, which count in the balances
    for (const { userId, groupId, storedBalance, expectedBalance } of await this.findWrongBalances()) {
      const label = `user ${userId}, group ${groupId}: balance ${storedBalance} => ${expectedBalance}`;
      const isFixed = await this.fix(label, () => this.paymentsService.updateUserBalance(userId, groupId));
      if (isFixed) summary.balances++;
      else summary.errors++;
    }

    this.logger.log(`Balances check: ${JSON.stringify(summary)}`);
    return summary;
  }

  /** One failure must not prevent the other fixes. The amounts are computed again in the transaction of each fix. */
  private async fix(label: string, action: () => Promise<unknown>): Promise<boolean> {
    try {
      await action();
      this.logger.log(`Fixed ${label}`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to fix ${label}: ${error instanceof Error ? error.stack : String(error)}`);
      return false;
    }
  }

  private findWrongTotals(now: Date): Promise<{ id: number }[]> {
    return this.subscriptionsRepo.query(
      `SELECT s.id
      FROM Subscription s
      INNER JOIN Catalog c ON c.id = s.catalogId
      LEFT JOIN Operation o ON o.subscriptionId = s.id AND o.userId = s.userId AND o.type = ?
      LEFT JOIN (
        SELECT uo.subscriptionId, SUM(ROUND(uo.quantity * uo.productPrice, 2)) AS total
        FROM UserOrder uo
        INNER JOIN Subscription s2 ON s2.id = uo.subscriptionId
        INNER JOIN Catalog c2 ON c2.id = s2.catalogId
        WHERE c2.endDate >= ? AND s2.splitPayments = 0
        GROUP BY uo.subscriptionId
      ) orders ON orders.subscriptionId = s.id
      WHERE c.endDate >= ? AND s.splitPayments = 0 AND ABS(IFNULL(o.amount, 0) + IFNULL(orders.total, 0)) > ?`,
      [OperationType.SubscriptionTotal, now, now, TOTAL_TOLERANCE],
    );
  }

  /** Subscriptions with a total per member: moving a distribution is enough to change who gets the next baskets */
  private async findWrongSplitTotals(now: Date): Promise<{ id: number }[]> {
    const rows: { id: number; userId: number | null; amount: number | null }[] = await this.subscriptionsRepo.query(
      `SELECT s.id, o.userId, o.amount
      FROM Subscription s
      INNER JOIN Catalog c ON c.id = s.catalogId
      LEFT JOIN Operation o ON o.subscriptionId = s.id AND o.type = ?
      WHERE c.endDate >= ? AND s.splitPayments = 1`,
      [OperationType.SubscriptionTotal, now],
    );
    const shares = await this.subscriptionSharesService.getShares([...new Set(rows.map(({ id }) => id))]);
    return [...shares].flatMap(([id, subscriptionShares]) => {
      const operations = rows.filter((row) => row.id === id && row.userId !== null);
      const userIds = new Set([...subscriptionShares, ...operations].map(({ userId }) => userId));
      const isWrong = [...userIds].some((userId) => {
        const ordersTotal = subscriptionShares.find((share) => share.userId === userId)?.ordersTotal ?? 0;
        const recorded = operations.filter((o) => o.userId === userId).reduce((total, o) => total + o.amount, 0);
        return Math.abs(recorded + ordersTotal) > BALANCE_TOLERANCE;
      });
      return isWrong ? [{ id }] : [];
    });
  }

  /** Group by group: the orders of all the open catalogs are too many for a single query */
  private async findWrongBalances(): Promise<WrongBalance[]> {
    const groups: { groupId: number }[] = await this.subscriptionsRepo.query('SELECT DISTINCT groupId FROM UserGroup');
    const wrongBalances: WrongBalance[] = [];
    for (const { groupId } of groups) {
      wrongBalances.push(...(await this.paymentsService.findWrongBalances(groupId)));
    }
    return wrongBalances;
  }
}
