import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { computeUserOrdersAmount } from 'camap-common';
import { DeepPartial, LessThanOrEqual, MoreThanOrEqual, Repository } from 'typeorm';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { OperationEntity } from '../../payments/entities/operation.entity';
import { OperationType } from '../../payments/OperationType';
import { OperationsService } from '../../payments/services/operations.service';
import { PaymentsService } from '../../payments/services/payments.service';
import { UserOrderEntity } from '../../shop/entities/user-order.entity';
import { CsaSubscriptionEntity } from '../entities/csa-subscription.entity';
import { UserGroupEntity } from '../entities/user-group.entity';

@Injectable()
export class CsaSubscriptionsService {
  constructor(
    @InjectRepository(CsaSubscriptionEntity)
    private readonly subscriptionsRepo: Repository<CsaSubscriptionEntity>,
    private readonly operationsService: OperationsService,
    @InjectRepository(OperationEntity)
    private readonly operationRepo: Repository<OperationEntity>,
    @InjectRepository(UserOrderEntity)
    private readonly ordersRepo: Repository<UserOrderEntity>,
    private readonly paymentService: PaymentsService,
  ) { }

  async findOneById(id: number) {
    return this.subscriptionsRepo.findOne(id);
  }

  findByUserIdAndCatalogId(
    userId: number,
    catalogId: number
  ) {
    return this.subscriptionsRepo.findOne({
      where: [
        { userId, catalogId },
        { userId2: userId, catalogId },
      ],
    });
  }

  findByCatalogId(catalogId: number) {
    return this.subscriptionsRepo.find({
      where: {
        catalogId,
      },
    });
  }

  findByUserId(userId: number) {
    return this.subscriptionsRepo.find({ userId });
  }

  findByCatalogIdInRange(catalogId: number, { from, to }: { from: Date; to: Date }) {
    return this.subscriptionsRepo.find({
      where: {
        catalogId,
        startDate: LessThanOrEqual(to),
        endDate: MoreThanOrEqual(from),
      },
    });
  }

  findOneByCatalogAndUserInDate(
    catalogId: number,
    userId: number,
    startDate: Date,
    endDate: Date,
  ) {
    return this.subscriptionsRepo.findOne({
      where: {
        userId,
        catalogId,
        startDate: LessThanOrEqual(startDate),
        endDate: MoreThanOrEqual(endDate),
      },
    });
  }

  async getActives(groupId: number, activeContractsId: number[]) {
    return this.subscriptionsRepo
      .createQueryBuilder('s')
      .select('s.*')
      .addFrom(UserGroupEntity, 'ug')
      .where(
        `(s.userId = ug.userId OR s.userId2 = ug.userId) 
      AND ug.groupId = ${groupId}
      AND s.catalogId IN (${activeContractsId.length > 0 ? activeContractsId : null})
      AND s.endDate > NOW()
      AND s.startDate < NOW()`,
      )
      .getRawMany<CsaSubscriptionEntity>();
  }

  @Transactional()
  async update(
    idOrIds: number | number[],
    partial: DeepPartial<CsaSubscriptionEntity>,
  ) {
    return this.subscriptionsRepo.update(idOrIds, partial);
  }

  async isPaid(subscription: CsaSubscriptionEntity): Promise<boolean> {
    return (await this.getBalance(subscription)) >= 0;
  }

  /**
    Get subscription balance
  **/
  async getBalance(subscription: CsaSubscriptionEntity): Promise<number> {
    return (
      (await this.getPaymentsTotal(subscription)) -
      (await this.getTotalPrice(subscription))
    );
  }

  /**
    Get total of payment operations linked to this subscription
  **/
  async getPaymentsTotal(subscription: CsaSubscriptionEntity): Promise<number> {
    const operations = await this.operationsService.findBySubscriptionId(
      subscription.id,
    );
    const paymentOperations = operations.filter(
      (o) => o.type === OperationType.Payment,
    );
    return paymentOperations.reduce((acc, o) => (acc += o.amount), 0);
  }

  /**
    Get total cost of subscription orders
  **/
  async getTotalPrice(subscription: CsaSubscriptionEntity): Promise<number> {
    const orders = await this.findUserOrdersBySubscription(subscription.id);
    return computeUserOrdersAmount(orders);
  }

  async findSubscriptionTotalOperation(userId: number, subscriptionId: number) {
    return this.operationRepo.findOne({
      userId,
      subscriptionId,
      type: OperationType.SubscriptionTotal,
    });
  }

  /**
   * Creates or updates the operation holding the total of the subscription orders (debit),
   * then updates the member balance when it changed (camap-hx SubscriptionService.createOrUpdateTotalOperation).
   */
  @Transactional()
  async createOrUpdateTotalOperation(
    subscription: CsaSubscriptionEntity,
  ): Promise<OperationEntity> {
    const totalOperation = await this.operationRepo.findOne(
      { userId: subscription.userId, subscriptionId: subscription.id, type: OperationType.SubscriptionTotal },
      { lock: { mode: 'pessimistic_write' } },
    );
    const amount = -(await this.getTotalPrice(subscription));
    if (totalOperation && totalOperation.amount === amount) return totalOperation;

    if (totalOperation) {
      totalOperation.amount = amount;
      totalOperation.date = new Date();
    }
    const savedOperation = totalOperation
      ? await this.operationRepo.save(totalOperation)
      : await this.operationRepo.save(
          this.operationRepo.create({
            userId: subscription.userId,
            groupId: (await subscription.catalog).groupId,
            name: 'Total Commandes',
            amount,
            date: new Date(),
            pending: false,
            type: OperationType.SubscriptionTotal,
            subscriptionId: subscription.id,
          }),
        );

    await this.paymentService.updateUserBalance(savedOperation.userId, savedOperation.groupId);
    return savedOperation;
  }

  async findUserOrdersBySubscription(subscriptionId: number) {
    return this.ordersRepo.find({ subscriptionId });
  }
}
