import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { roundPrice } from 'camap-common';
import { Repository } from 'typeorm';
import { UserOrderEntity } from '../../shop/entities/user-order.entity';
import { OperationEntity } from '../entities/operation.entity';
import { OperationType } from '../OperationType';

/** Même arrondi que roundPrice() : le ROUND() de MySQL traite autrement les demi-centimes des nombres flottants */
const sqlRoundPrice = (expression: string): string => `(FLOOR((${expression}) * 100 + 0.5) / 100)`;

/** Même calcul que computeUserOrderAmount() */
const ORDER_AMOUNT = sqlRoundPrice(
  `${sqlRoundPrice('userOrder.quantity * userOrder.productPrice')} * (1 + IFNULL(userOrder.feesRate, 0) / 100)`,
);

interface SubscriptionTotal {
  subscriptionId: number;
  total: number;
}

@Injectable()
export class SubscriptionBalancesService {
  constructor(
    @InjectRepository(OperationEntity)
    private readonly operationsRepo: Repository<OperationEntity>,
    @InjectRepository(UserOrderEntity)
    private readonly ordersRepo: Repository<UserOrderEntity>,
  ) {}

  /**
   * Paiements moins commandes : même calcul que CsaSubscriptionsService.getBalance(), pour plusieurs souscriptions
   * à la fois. Les montants sont additionnés par la base : un groupe peut avoir des centaines de milliers de commandes.
   */
  async getBalances(subscriptionIds: number[]): Promise<Map<number, number>> {
    if (subscriptionIds.length === 0) return new Map();

    const payments = await this.operationsRepo
      .createQueryBuilder('operation')
      .select('operation.subscriptionId', 'subscriptionId')
      .addSelect('SUM(operation.amount)', 'total')
      .where('operation.subscriptionId IN (:...subscriptionIds) AND operation.type = :type', {
        subscriptionIds,
        type: OperationType.Payment,
      })
      .groupBy('operation.subscriptionId')
      .getRawMany<SubscriptionTotal>();
    const orders = await this.ordersRepo
      .createQueryBuilder('userOrder')
      .select('userOrder.subscriptionId', 'subscriptionId')
      .addSelect(`SUM(${ORDER_AMOUNT})`, 'total')
      .where('userOrder.subscriptionId IN (:...subscriptionIds) AND userOrder.quantity > 0', { subscriptionIds })
      .groupBy('userOrder.subscriptionId')
      .getRawMany<SubscriptionTotal>();

    const paymentTotals = new Map(payments.map(({ subscriptionId, total }) => [subscriptionId, total]));
    const orderTotals = new Map(orders.map(({ subscriptionId, total }) => [subscriptionId, total]));
    return new Map(
      subscriptionIds.map((id) => [id, roundPrice((paymentTotals.get(id) ?? 0) - (orderTotals.get(id) ?? 0))]),
    );
  }
}
