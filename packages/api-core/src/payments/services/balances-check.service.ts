import { forwardRef, Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { CsaSubscriptionsService } from '../../groups/services/csa-subscriptions.service';
import { OperationType } from '../OperationType';
import { PaymentsService } from './payments.service';

export interface BalancesCheckSummary {
  /** subscription total operations fixed */
  totals: number;
  /** member balances fixed */
  balances: number;
  errors: number;
}

interface WrongBalance {
  userId: number;
  groupId: number;
  storedBalance: number;
  expectedBalance: number;
}

/** Below one cent and a half, the difference comes from the rounding of the orders */
const TOTAL_TOLERANCE = 0.015;
const BALANCE_TOLERANCE = 0.005;

/**
 * Fixes the stored amounts that do not match the orders and the operations any more:
 * - the total operation of the subscriptions, for the running catalogs only (the amounts due of the past are left as is);
 * - the balance of the members.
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
  ) {}

  async run(now: Date): Promise<BalancesCheckSummary> {
    const summary: BalancesCheckSummary = { totals: 0, balances: 0, errors: 0 };

    for (const { id } of await this.findWrongTotals(now)) {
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
        WHERE c2.endDate >= ?
        GROUP BY uo.subscriptionId
      ) orders ON orders.subscriptionId = s.id
      WHERE c.endDate >= ? AND ABS(IFNULL(o.amount, 0) + IFNULL(orders.total, 0)) > ?`,
      [OperationType.SubscriptionTotal, now, now, TOTAL_TOLERANCE],
    );
  }

  /** Same rule as PaymentsService.getGroupBalances(), for all the groups */
  private findWrongBalances(): Promise<WrongBalance[]> {
    return this.subscriptionsRepo.query(
      `SELECT ug.userId, ug.groupId, ug.balance AS storedBalance, ROUND(IFNULL(computed.balance, 0), 2) AS expectedBalance
      FROM UserGroup ug
      LEFT JOIN (
        SELECT o.userId, o.groupId, SUM(o.amount) AS balance
        FROM Operation o
        INNER JOIN Subscription s ON s.id = o.subscriptionId
        WHERE YEAR(s.startDate) > 2022
        GROUP BY o.userId, o.groupId
      ) computed ON computed.userId = ug.userId AND computed.groupId = ug.groupId
      WHERE ABS(ug.balance - ROUND(IFNULL(computed.balance, 0), 2)) > ?`,
      [BALANCE_TOLERANCE],
    );
  }
}
