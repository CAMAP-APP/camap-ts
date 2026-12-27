import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { roundPrice } from 'camap-common';
import { DeepPartial, In, Repository, SelectQueryBuilder } from 'typeorm';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { checkDeleted } from '../../common/utils';
import { UserGroupsService } from '../../groups/services/user-groups.service';
import { CsaSubscriptionsService } from '../../groups/services/csa-subscriptions.service';
import {
  OperationData,
  OperationEntity,
  PaymentOperationTypeData,
} from '../entities/operation.entity';
import { ON_THE_SPOT_PAYMENT_TYPES, PaymentTypeId } from '../interfaces';
import { OperationType } from '../OperationType';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { getOpenAccountsParams, OPEN_ACCOUNTS } from '../utils/open-accounts';
import { SubscriptionSharesService } from './subscription-shares.service';

export const BALANCE_TOLERANCE = 0.005;

export interface WrongBalance {
  userId: number;
  groupId: number;
  storedBalance: number;
  expectedBalance: number;
}

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(OperationEntity)
    private readonly operationRepo: Repository<OperationEntity>,
    @Inject(forwardRef(() => UserGroupsService))
    private readonly userGroupsService: UserGroupsService,
    @Inject(forwardRef(() => CsaSubscriptionsService))
    private readonly csasubscriptionsService: CsaSubscriptionsService,
    @InjectRepository(CsaSubscriptionEntity)
    private readonly subscriptionRepo: Repository<CsaSubscriptionEntity>,
    private readonly subscriptionSharesService: SubscriptionSharesService,
  ) { }

  async findOneById(id: number, lock = false) {
    return this.operationRepo.findOne(id, {
      ...(lock ? { lock: { mode: 'pessimistic_write' } } : {}),
    });
  }

  async findPartialByUserId(
    userId: number,
  ): Promise<Pick<OperationEntity, 'id' | 'amount'>[]> {
    return this.operationRepo
      .createQueryBuilder('o')
      .select('o.id, o.amount, o.userId')
      .where(`o.userId = ${userId}`)
      .getRawMany();
  }

  /**
   * Record a new non-payment operation
   */
  @Transactional()
  async makeNonPaymentOperation(
    userId: number,
    groupId: number,
    type: OperationType,
    amount: number,
    name: string,
    date: Date,
    pending: boolean,
    data?: OperationData,
    subscriptionId?: number,
  ): Promise<OperationEntity> {
    return this.operationRepo.save({
      userId,
      groupId,
      name,
      amount,
      date,
      pending,
      type,
      data,
      subscriptionId,
    });
  }

  /**
   * Record a new payment operation
   */
  @Transactional()
  async makePaymentOperation({
    userId,
    groupId,
    type,
    amount,
    name,
    date = new Date(),
    pending = true,
    relation,
    remoteOpId,
  }: {
    userId: number;
    groupId: number;
    type: PaymentTypeId;
    amount: number;
    name: string;
    date?: Date;
    pending?: boolean;
    relation?: OperationEntity;
    remoteOpId?: string;
  }): Promise<OperationEntity> {
    if (!!relation) {
      const relatedPaymentOperations = await this.getRelatedPayments(relation);

      let relatedPaymentOperationToUpdate: OperationEntity;
      if (type === 'onthespot') {
        // If we already had an unpaid onTheSpot payment, let's reuse it.
        relatedPaymentOperationToUpdate = relatedPaymentOperations.find((o) => {
          const data = o.data as PaymentOperationTypeData;
          return (
            o.pending &&
            (data.type === PaymentTypeId.onthespot ||
              ON_THE_SPOT_PAYMENT_TYPES.includes(data.type))
          );
        });
      }
      if (type === 'transfer') {
        // If we already had an unpaid transfer payment, let's reuse it.
        relatedPaymentOperationToUpdate = relatedPaymentOperations.find((o) => {
          const data = o.data as PaymentOperationTypeData;
          return o.pending && data.type === PaymentTypeId.transfer;
        });
      }

      if (relatedPaymentOperationToUpdate) {
        const newAmount = roundPrice(
          relatedPaymentOperationToUpdate.amount + amount,
        );
        await this.operationRepo.update(relatedPaymentOperationToUpdate.id, {
          amount: newAmount,
        });
        await this.updateUserBalance(userId, groupId);
        return {
          ...relatedPaymentOperationToUpdate,
          amount: newAmount,
        } as OperationEntity;
      }
    }

    const data: PaymentOperationTypeData = { type };
    if (remoteOpId) data.remoteOpId = remoteOpId;

    const operationInput = this.operationRepo.create({
      userId,
      groupId,
      name,
      amount,
      date,
      pending,
      type: OperationType.Payment,
      raw_data: JSON.stringify(data),
    });
    if (relation) operationInput.relation = relation;

    const operation = await this.operationRepo.save(operationInput);

    await this.updateUserBalance(userId, groupId);

    return operation;
  }

  /**
   * update user balance
   */
  @Transactional()
  async updateUserBalance(userId: number, groupId: number) {
    const balance = await this.getUserBalance(userId, groupId);
    return this.userGroupsService.update(userId, groupId, { balance });
  }

  /**
   * Balance of a member: payments minus orders, for the catalogs of the group whose accounts are not closed.
   * Same rule as PaymentService.updateUserBalance() in camap-hx.
   */
  async getUserBalance(userId: number, groupId: number): Promise<number> {
    const subscriptions = await this.createOpenSubscriptionsQuery(groupId)
      .leftJoin(OperationEntity, 'operation', 'operation.subscriptionId = sub.id AND operation.userId = :userId', { userId })
      // a former second member keeps the operations of their share
      .andWhere('(sub.userId = :userId OR sub.userId2 = :userId OR operation.id IS NOT NULL)', { userId })
      .getRawMany<{ id: number }>();
    return (await this.sumBalances(subscriptions)).get(userId) ?? 0;
  }

  /**
   * Up to date balances of a whole group, by user id. The members without any open subscription are left out.
   */
  async getGroupBalances(groupId: number): Promise<Map<number, number>> {
    return this.sumBalances(await this.createOpenSubscriptionsQuery(groupId).getRawMany<{ id: number }>());
  }

  /** Members of the group whose stored balance is not up to date */
  async findWrongBalances(groupId: number): Promise<WrongBalance[]> {
    const expectedBalances = await this.getGroupBalances(groupId);
    const members = await this.userGroupsService.find({ where: { groupId }, select: ['userId', 'groupId', 'balance'] });
    return members
      .map(({ userId, balance }) => ({
        userId,
        groupId,
        storedBalance: balance,
        expectedBalance: expectedBalances.get(userId) ?? 0,
      }))
      .filter(({ storedBalance, expectedBalance }) => Math.abs(storedBalance - expectedBalance) > BALANCE_TOLERANCE);
  }

  /** To call when the accounts of a catalog are closed or opened again */
  @Transactional()
  async updateGroupBalances(groupId: number): Promise<void> {
    for (const { userId, expectedBalance } of await this.findWrongBalances(groupId)) {
      await this.userGroupsService.update(userId, groupId, { balance: expectedBalance });
    }
  }

  private createOpenSubscriptionsQuery(groupId: number): SelectQueryBuilder<CsaSubscriptionEntity> {
    return this.subscriptionRepo
      .createQueryBuilder('sub')
      .select('sub.id', 'id')
      .distinct(true)
      .innerJoin('sub.catalog', 'catalog')
      .where('catalog.groupId = :groupId', { groupId })
      .andWhere(OPEN_ACCOUNTS, getOpenAccountsParams(new Date()));
  }

  private async sumBalances(subscriptions: { id: number }[]): Promise<Map<number, number>> {
    const shares = await this.subscriptionSharesService.getShares(subscriptions.map(({ id }) => id));
    const balances = new Map<number, number>();
    [...shares.values()]
      .flat()
      .forEach(({ userId, balance }) => balances.set(userId, roundPrice((balances.get(userId) ?? 0) + balance)));
    return balances;
  }

  /**
   * get payments linked to an order operation
   */
  async getRelatedPayments(
    operation: OperationEntity,
    lock = false,
  ): Promise<OperationEntity[]> {
    return this.operationRepo.find({
      where: {
        relationId: operation.id,
        type: OperationType.Payment,
      },
      ...(lock ? { lock: { mode: 'pessimistic_write' } } : {}),
    });
  }

  async getRelatedPaymentsFromManyOperations(
    operationIds: number[],
  ): Promise<OperationEntity[]> {
    return this.operationRepo.find({
      where: {
        relationId: In(operationIds),
        type: OperationType.Payment,
      },
    });
  }

  @Transactional()
  async deleteOperation(
    operation: Pick<OperationEntity, 'id'>,
  ): Promise<number | null> {
    const result = await this.operationRepo.delete(operation);
    return checkDeleted(result) ? operation.id : null;
  }

  @Transactional()
  async updateOperation(operation: DeepPartial<OperationEntity>) {
    return this.operationRepo.save(operation);
  }

  @Transactional()
  async updateOperations(
    ids: number[],
    partialOperation: DeepPartial<OperationEntity>,
  ) {
    return this.operationRepo.update(ids, partialOperation);
  }

  /**
   * Update a payment operation
   */
  @Transactional()
  async updatePaymentOperation(
    userId: number,
    groupId: number,
    operation: OperationEntity,
    amount: number,
  ): Promise<OperationEntity> {
    operation.amount += Math.abs(amount);
    const updatedOperation = await this.updateOperation(operation);
    this.updateUserBalance(userId, groupId);
    return updatedOperation;
  }

  @Transactional()
  async validatePayment(
    operation: OperationEntity,
    {
      onthespotType,
      skipUpdateBalance = false,
    }: { onthespotType?: PaymentTypeId; skipUpdateBalance?: boolean } = {},
  ) {
    operation.pending = false;
    if (onthespotType) {
      operation.data = { type: onthespotType } as PaymentOperationTypeData;
    }
    operation = await this.updateOperation(operation);

    if (!skipUpdateBalance) {
      await this.updateUserBalance(operation.userId, operation.groupId);
    }

    return operation;
  }
}
