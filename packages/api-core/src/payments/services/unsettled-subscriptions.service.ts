import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { roundPrice, userSortCompare } from 'camap-common';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { ManagedCatalogs } from '../../groups/services/user-groups.service';
import {
  MemberUnsettledSubscription,
  UnsettledCatalog,
  UnsettledCatalogSubscription,
} from '../types/unsettled-subscriptions.type';
import { toDay } from '../utils/to-day';
import { SubscriptionSharesService } from './subscription-shares.service';

/** Même limite que le solde global des membres (cf. PaymentsService) */
export const FIRST_START_DATE = '2023-01-01';

interface EndedCatalogRow {
  id: number;
  catalogId: number;
  catalogName: string;
  vendorName: string;
  startDate: Date;
  endDate: Date;
  holderId: number;
  userId2: number | null;
  firstName: string;
  lastName: string;
  firstName2: string | null;
  lastName2: string | null;
}

type MemberRow = Pick<
  EndedCatalogRow,
  'id' | 'catalogId' | 'catalogName' | 'vendorName' | 'startDate' | 'endDate'
>;

/** Souscriptions dont le solde est négatif : il reste une somme à payer */
@Injectable()
export class UnsettledSubscriptionsService {
  constructor(
    @InjectRepository(CsaSubscriptionEntity)
    private readonly subscriptionsRepo: Repository<CsaSubscriptionEntity>,
    private readonly subscriptionSharesService: SubscriptionSharesService,
  ) {}

  /** Catalogues terminés du groupe, du plus récent au plus ancien, limités à ceux que l'utilisateur gère */
  async findEndedCatalogs(groupId: number, managedCatalogs: ManagedCatalogs, now: Date): Promise<UnsettledCatalog[]> {
    if (managedCatalogs !== 'all' && managedCatalogs.length === 0) return [];

    const query = this.createQuery(groupId)
      .addSelect('catalog.startDate', 'startDate')
      .addSelect('catalog.endDate', 'endDate')
      .addSelect('subscription.userId', 'holderId')
      .addSelect('subscription.userId2', 'userId2')
      .addSelect('user.firstName', 'firstName')
      .addSelect('user.lastName', 'lastName')
      .addSelect('user2.firstName', 'firstName2')
      .addSelect('user2.lastName', 'lastName2')
      .innerJoin('subscription.user', 'user')
      .leftJoin('subscription.user2', 'user2')
      .andWhere('catalog.endDate < :now', { now })
      .orderBy('catalog.endDate', 'DESC')
      .addOrderBy('catalog.id', 'DESC');
    if (managedCatalogs !== 'all') query.andWhere('catalog.id IN (:...managedCatalogs)', { managedCatalogs });
    const rows = await this.getUnsettledShares(await query.getRawMany<EndedCatalogRow>());

    const catalogs = new Map<number, UnsettledCatalog>();
    rows.forEach((row) => {
      const catalog = catalogs.get(row.catalogId) ?? {
        id: row.catalogId,
        name: row.catalogName,
        vendorName: row.vendorName,
        startDate: toDay(row.startDate),
        endDate: toDay(row.endDate),
        balance: 0,
        subscriptions: [],
      };
      catalog.balance = roundPrice(catalog.balance + row.balance);
      catalog.subscriptions.push(this.toCatalogSubscription(row));
      catalogs.set(row.catalogId, catalog);
    });
    catalogs.forEach(({ subscriptions }) => subscriptions.sort((a, b) => userSortCompare(a.user, b.user)));
    return [...catalogs.values()];
  }

  /**
   * Souscriptions terminées d'un membre dans un groupe, de la plus récente à la plus ancienne.
   * Une souscription alternée compte pour son titulaire seulement, sauf si les paiements sont partagés.
   */
  async findByMember(
    groupId: number,
    userId: number,
    managedCatalogs: ManagedCatalogs,
    now: Date,
  ): Promise<MemberUnsettledSubscription[]> {
    const rows = await this.createQuery(groupId)
      .addSelect('subscription.startDate', 'startDate')
      .addSelect('subscription.endDate', 'endDate')
      .andWhere(
        '(subscription.userId = :userId OR (subscription.userId2 = :userId AND subscription.splitPayments = 1))',
        { userId },
      )
      .andWhere('subscription.endDate < :now', { now })
      .orderBy('subscription.endDate', 'DESC')
      .addOrderBy('subscription.id', 'DESC')
      .getRawMany<MemberRow>();

    const unsettledRows = (await this.getUnsettledShares(rows)).filter((row) => row.payerId === userId);
    return unsettledRows.map((row) => ({
      id: row.id,
      catalogName: row.catalogName,
      vendorName: row.vendorName,
      startDate: toDay(row.startDate),
      endDate: toDay(row.endDate),
      balance: row.balance,
      canManagePayments: managedCatalogs === 'all' || managedCatalogs.includes(row.catalogId),
    }));
  }

  private createQuery(groupId: number): SelectQueryBuilder<CsaSubscriptionEntity> {
    return this.subscriptionsRepo
      .createQueryBuilder('subscription')
      .select('subscription.id', 'id')
      .addSelect('catalog.id', 'catalogId')
      .addSelect('catalog.name', 'catalogName')
      .addSelect('vendor.name', 'vendorName')
      .innerJoin('subscription.catalog', 'catalog')
      .innerJoin('catalog.vendor', 'vendor')
      .where('catalog.groupId = :groupId AND subscription.startDate >= :firstStartDate', {
        groupId,
        firstStartDate: FIRST_START_DATE,
      });
  }

  /** Une ligne par membre dont la part a un solde négatif */
  private async getUnsettledShares<T extends { id: number }>(
    rows: T[],
  ): Promise<(T & { payerId: number; balance: number })[]> {
    const shares = await this.subscriptionSharesService.getShares(rows.map(({ id }) => id));
    return rows.flatMap((row) =>
      (shares.get(row.id) ?? [])
        .filter(({ balance }) => balance < 0)
        .map(({ userId, balance }) => ({ ...row, payerId: userId, balance })),
    );
  }

  private toCatalogSubscription(
    row: EndedCatalogRow & { payerId: number; balance: number },
  ): UnsettledCatalogSubscription {
    const holder = { firstName: row.firstName, lastName: row.lastName };
    const secondMember = row.userId2 === null ? null : { firstName: row.firstName2, lastName: row.lastName2 };
    const isSecondMember = row.payerId === row.userId2;
    return {
      subscriptionId: row.id,
      userId: row.payerId,
      user: isSecondMember ? secondMember : holder,
      user2: isSecondMember ? holder : secondMember,
      balance: row.balance,
    };
  }
}
