import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { UserEntity } from '../../users/models/user.entity';
import { CatalogEntity } from '../../vendors/entities/catalog.entity';
import { OperationEntity, PaymentOperationTypeData } from '../entities/operation.entity';
import { OperationType } from '../OperationType';
import { SubscriptionPayment, SubscriptionPayments } from '../types/subscription-payments.type';
import { toDay } from '../utils/to-day';
import { SubscriptionSharesService } from './subscription-shares.service';

/** Page des paiements d'une souscription, par membre */
@Injectable()
export class SubscriptionPaymentsService {
  constructor(
    @InjectRepository(CsaSubscriptionEntity)
    private readonly subscriptionsRepo: Repository<CsaSubscriptionEntity>,
    @InjectRepository(OperationEntity)
    private readonly operationsRepo: Repository<OperationEntity>,
    @InjectRepository(UserEntity)
    private readonly usersRepo: Repository<UserEntity>,
    private readonly subscriptionSharesService: SubscriptionSharesService,
  ) {}

  findSubscription(subscriptionId: number): Promise<CsaSubscriptionEntity | undefined> {
    return this.subscriptionsRepo.findOne(subscriptionId);
  }

  /** @param onlyUserId limite une souscription partagée à la part de ce membre */
  async getPayments(
    subscription: CsaSubscriptionEntity,
    onlyUserId: number | null,
    now: Date,
  ): Promise<SubscriptionPayments> {
    const catalog = await subscription.catalog;
    const isSplit = subscription.splitPayments && subscription.userId2 !== null;
    const allShares = (await this.subscriptionSharesService.getShares([subscription.id])).get(subscription.id) ?? [];
    const shares =
      subscription.splitPayments && onlyUserId !== null
        ? allShares.filter(({ userId }) => userId === onlyUserId)
        : allShares;

    const userIds = shares.map(({ userId }) => userId);
    const users = new Map((await this.usersRepo.findByIds(userIds)).map((user) => [user.id, user]));
    const transferUserIds = await this.findTransferUserIds(subscription.id, catalog, userIds, now);
    const operations = await this.operationsRepo.find({
      where: { subscriptionId: subscription.id, type: OperationType.Payment },
      order: { date: 'DESC', id: 'DESC' },
    });
    return {
      subscriptionId: subscription.id,
      catalogId: catalog.id,
      catalogName: catalog.name,
      vendorName: (await catalog.vendor).name,
      isSplit,
      shares: shares.flatMap(({ userId, ordersTotal, balance }) => {
        const user = users.get(userId);
        if (!user) return [];
        const payments = operations
          .filter((operation) => !subscription.splitPayments || operation.userId === userId)
          .map(toSubscriptionPayment);
        return [{ userId, user, ordersTotal, balance, canTransferBalance: transferUserIds.has(userId), payments }];
      }),
    };
  }

  /**
   * Membres qui peuvent transférer leur solde : ils paient une autre souscription non terminée du même producteur.
   * Même règle que la page de transfert (SubscriptionService.getUserVendorNotClosedSubscriptions de camap-hx).
   */
  private async findTransferUserIds(
    subscriptionId: number,
    { vendorId }: CatalogEntity,
    userIds: number[],
    now: Date,
  ): Promise<Set<number>> {
    if (userIds.length === 0) return new Set();
    const others = await this.subscriptionsRepo
      .createQueryBuilder('subscription')
      .innerJoin('subscription.catalog', 'catalog')
      .where('subscription.id != :subscriptionId', { subscriptionId })
      .andWhere('catalog.vendorId = :vendorId', { vendorId })
      .andWhere('subscription.endDate >= :now', { now })
      .andWhere(
        new Brackets((payer) =>
          payer
            .where('subscription.userId IN (:...userIds)', { userIds })
            .orWhere('(subscription.userId2 IN (:...userIds) AND subscription.splitPayments = 1)', { userIds }),
        ),
      )
      .getMany();
    return new Set(others.flatMap(({ userId, userId2, splitPayments }) => (splitPayments ? [userId, userId2] : [userId])));
  }
}

const toSubscriptionPayment = (operation: OperationEntity): SubscriptionPayment => ({
  id: operation.id,
  date: toDay(operation.date),
  label: operation.name,
  type: (operation.data as PaymentOperationTypeData | null)?.type ?? null,
  amount: operation.amount,
});
