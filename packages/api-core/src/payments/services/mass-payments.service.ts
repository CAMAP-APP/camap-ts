import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { roundPrice, userSortCompare } from 'camap-common';
import { In, Repository } from 'typeorm';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { UserEntity } from '../../users/models/user.entity';
import { CatalogEntity } from '../../vendors/entities/catalog.entity';
import { OperationEntity } from '../entities/operation.entity';
import { MANUAL_PAYMENT_TYPES } from '../interfaces';
import { OperationType } from '../OperationType';
import { MassPaymentsForm, MassPaymentsSubscription } from '../types/mass-payments-form.type';
import { MassPaymentInput } from '../types/mass-payments.input';
import { toDay } from '../utils/to-day';
import { PaymentsService } from './payments.service';
import { SubscriptionSharesService } from './subscription-shares.service';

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
    @InjectRepository(UserEntity)
    private readonly usersRepo: Repository<UserEntity>,
    private readonly paymentsService: PaymentsService,
    private readonly subscriptionSharesService: SubscriptionSharesService,
  ) {}

  findCatalog(catalogId: number): Promise<CatalogEntity | undefined> {
    return this.catalogsRepo.findOne(catalogId);
  }

  async getForm(catalogId: number): Promise<MassPaymentsForm> {
    const subscriptions = await this.subscriptionsRepo.find({
      where: { catalogId },
      order: { id: 'ASC' },
    });
    const shares = await this.subscriptionSharesService.getShares(subscriptions.map(({ id }) => id));
    const userIds = subscriptions.flatMap((s) => [
      s.userId2,
      ...(shares.get(s.id) ?? []).map(({ userId }) => userId),
    ]);
    const users = new Map(
      (await this.usersRepo.findByIds([...new Set(userIds.filter((id) => id !== null))])).map((user) => [user.id, user]),
    );

    const rows = subscriptions.flatMap((subscription): MassPaymentsSubscription[] => {
      const { id, userId: holderId, userId2, splitPayments, startDate, endDate } = subscription;
      return (shares.get(id) ?? []).map(({ userId, balance }) => ({
        subscriptionId: id,
        userId,
        isSplit: splitPayments && userId2 !== null,
        user: users.get(userId),
        user2: users.get(userId === holderId ? userId2 : holderId) ?? null,
        startDate: toDay(startDate),
        endDate: toDay(endDate),
        balance,
      }));
    });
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
    const shares = await this.subscriptionSharesService.getShares(subscriptions.map(({ id }) => id));
    const payerIds = new Map(subscriptions.map((s) => [s.id, (shares.get(s.id) ?? []).map(({ userId }) => userId)]));
    if (payments.some(({ subscriptionId }) => !payerIds.has(subscriptionId))) {
      throw new BadRequestException('Some subscriptions do not belong to this catalog');
    }
    if (payments.some(({ subscriptionId, userId }) => !payerIds.get(subscriptionId).includes(userId))) {
      throw new BadRequestException('Some members have nothing to pay for this subscription');
    }

    const date = new Date();
    await this.operationsRepo.save(
      payments.map(({ subscriptionId, userId, amount, type, label }) =>
        this.operationsRepo.create({
          userId,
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

    for (const userId of new Set(payments.map((payment) => payment.userId))) {
      await this.paymentsService.updateUserBalance(userId, catalog.groupId);
    }
    return payments.length;
  }
}
