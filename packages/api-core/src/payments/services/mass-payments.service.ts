import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { computeUserOrdersAmount, roundPrice, userSortCompare } from 'camap-common';
import { format } from 'date-fns';
import { In, Repository } from 'typeorm';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { UserOrderEntity } from '../../shop/entities/user-order.entity';
import { CatalogEntity } from '../../vendors/entities/catalog.entity';
import { OperationEntity } from '../entities/operation.entity';
import { MANUAL_PAYMENT_TYPES } from '../interfaces';
import { OperationType } from '../OperationType';
import { MassPaymentsForm, MassPaymentsSubscription } from '../types/mass-payments-form.type';
import { MassPaymentInput } from '../types/mass-payments.input';
import { PaymentsService } from './payments.service';

/** Les dates en base sont à l'heure de Paris et lues telles quelles : pas de conversion de fuseau. */
const toDay = (dbDate: Date): string => format(dbDate, 'yyyy-MM-dd');

/** Saisie des paiements de toutes les souscriptions d'un catalogue (repris de SubscriptionAdmin.doMassPayments de camap-hx) */
@Injectable()
export class MassPaymentsService {
  constructor(
    @InjectRepository(CatalogEntity)
    private readonly catalogsRepo: Repository<CatalogEntity>,
    @InjectRepository(CsaSubscriptionEntity)
    private readonly subscriptionsRepo: Repository<CsaSubscriptionEntity>,
    @InjectRepository(OperationEntity)
    private readonly operationsRepo: Repository<OperationEntity>,
    @InjectRepository(UserOrderEntity)
    private readonly ordersRepo: Repository<UserOrderEntity>,
    private readonly paymentsService: PaymentsService,
  ) {}

  findCatalog(catalogId: number): Promise<CatalogEntity | undefined> {
    return this.catalogsRepo.findOne(catalogId);
  }

  async getForm(catalogId: number): Promise<MassPaymentsForm> {
    const subscriptions = await this.subscriptionsRepo.find({
      where: { catalogId },
      relations: ['user', 'user2'],
      order: { id: 'ASC' },
    });
    const balances = await this.getSubscriptionBalances(subscriptions.map(({ id }) => id));

    const rows = await Promise.all(
      subscriptions.map(
        async (subscription): Promise<MassPaymentsSubscription> => ({
          id: subscription.id,
          user: await subscription.user,
          user2: (await subscription.user2) ?? null,
          startDate: toDay(subscription.startDate),
          endDate: toDay(subscription.endDate),
          balance: balances.get(subscription.id) ?? 0,
        }),
      ),
    );
    rows.sort((a, b) => userSortCompare(a.user, b.user));

    return { catalogId, paymentTypes: MANUAL_PAYMENT_TYPES, subscriptions: rows };
  }

  /**
   * Enregistre les paiements, rattachés à leur souscription, puis met à jour le solde des membres :
   * les paiements sans souscription ne comptent pas dans le solde.
   */
  @Transactional()
  async record(catalog: CatalogEntity, payments: MassPaymentInput[]): Promise<number> {
    const subscriptions = await this.subscriptionsRepo.find({
      id: In(payments.map(({ subscriptionId }) => subscriptionId)),
      catalogId: catalog.id,
    });
    const userIds = new Map(subscriptions.map(({ id, userId }) => [id, userId]));
    if (payments.some(({ subscriptionId }) => !userIds.has(subscriptionId))) {
      throw new BadRequestException('Some subscriptions do not belong to this catalog');
    }

    const date = new Date();
    await this.operationsRepo.save(
      payments.map(({ subscriptionId, amount, type, label }) =>
        this.operationsRepo.create({
          userId: userIds.get(subscriptionId),
          groupId: catalog.groupId,
          subscriptionId,
          name: label,
          amount: roundPrice(amount),
          date,
          pending: false,
          type: OperationType.Payment,
          raw_data: JSON.stringify({ type }),
        }),
      ),
    );

    for (const userId of new Set(userIds.values())) {
      await this.paymentsService.updateUserBalance(userId, catalog.groupId);
    }
    return payments.length;
  }

  /** Même calcul que CsaSubscriptionsService.getBalance(), pour toutes les souscriptions à la fois */
  private async getSubscriptionBalances(subscriptionIds: number[]): Promise<Map<number, number>> {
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
      .getRawMany<{ subscriptionId: number; total: number }>();
    const orders = await this.ordersRepo
      .createQueryBuilder('userOrder')
      .select('userOrder.subscriptionId', 'subscriptionId')
      .addSelect('userOrder.quantity', 'quantity')
      .addSelect('userOrder.productPrice', 'productPrice')
      .addSelect('userOrder.feesRate', 'feesRate')
      .where('userOrder.subscriptionId IN (:...subscriptionIds) AND userOrder.quantity > 0', { subscriptionIds })
      .getRawMany<Pick<UserOrderEntity, 'subscriptionId' | 'quantity' | 'productPrice' | 'feesRate'>>();

    const ordersBySubscription = new Map<number, typeof orders>();
    orders.forEach((order) => {
      const subscriptionOrders = ordersBySubscription.get(order.subscriptionId);
      if (subscriptionOrders) subscriptionOrders.push(order);
      else ordersBySubscription.set(order.subscriptionId, [order]);
    });
    const paymentTotals = new Map(payments.map(({ subscriptionId, total }) => [subscriptionId, total]));

    return new Map(
      subscriptionIds.map((id) => [
        id,
        roundPrice((paymentTotals.get(id) ?? 0) - computeUserOrdersAmount(ordersBySubscription.get(id) ?? [])),
      ]),
    );
  }
}
