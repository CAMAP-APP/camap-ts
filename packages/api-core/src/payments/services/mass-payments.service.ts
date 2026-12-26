import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { roundPrice, userSortCompare } from 'camap-common';
import { In, Repository } from 'typeorm';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { CatalogEntity } from '../../vendors/entities/catalog.entity';
import { OperationEntity } from '../entities/operation.entity';
import { MANUAL_PAYMENT_TYPES } from '../interfaces';
import { OperationType } from '../OperationType';
import { MassPaymentsForm, MassPaymentsSubscription } from '../types/mass-payments-form.type';
import { MassPaymentInput } from '../types/mass-payments.input';
import { toDay } from '../utils/to-day';
import { PaymentsService } from './payments.service';
import { SubscriptionBalancesService } from './subscription-balances.service';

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
    private readonly paymentsService: PaymentsService,
    private readonly subscriptionBalancesService: SubscriptionBalancesService,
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
    const balances = await this.subscriptionBalancesService.getBalances(subscriptions.map(({ id }) => id));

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
}
