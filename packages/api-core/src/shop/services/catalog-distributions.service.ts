import { BadRequestException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { formatUserName, roundPrice } from 'camap-common';
import { addDays, format, max, set, startOfDay, subHours } from 'date-fns';
import { utcToZonedTime, zonedTimeToUtc } from 'date-fns-tz';
import { In, Repository } from 'typeorm';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { TZ_PARIS } from '../../common/constants';
import { parseAbsentDistribIds } from '../../default-orders/default-orders';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { CsaSubscriptionsService } from '../../groups/services/csa-subscriptions.service';
import { VolunteersService } from '../../groups/services/volunteers.service';
import {
  SubscriptionShare,
  SubscriptionSharesService,
} from '../../payments/services/subscription-shares.service';
import { PlaceEntity } from '../../places/models/place.entity';
import { CacheService } from '../../tools/cache.service';
import { UserEntity } from '../../users/models/user.entity';
import { CatalogType } from '../../vendors/catalog.interface';
import { CatalogEntity } from '../../vendors/entities/catalog.entity';
import { DistributionEntity } from '../entities/distribution.entity';
import { MultiDistribEntity } from '../entities/multi-distrib.entity';
import { UserOrderEntity } from '../entities/user-order.entity';
import {
  CatalogDistribution,
  CatalogDistributionLock,
  CatalogDistributions,
} from '../types/catalog-distributions.type';

/** Dates given to explain why nothing was saved */
const MAX_REFUSED_DATES = 5;

/** Members given to explain why nothing was saved */
const MAX_REFUSED_MEMBERS = 3;

const HOURS_PER_DAY = 24;

interface OrderDates {
  start: Date;
  end: Date;
}

/** What decides whether a participation can be changed */
interface CatalogState {
  hasSubscriptions: boolean;
  subscriptions: CsaSubscriptionEntity[];
  alternatingSubscriptionsCount: number;
  /** By subscription */
  shares: Map<number, SubscriptionShare[]>;
  /** By distribution, then by subscription */
  ordersTotals: Map<number, Map<number, number>>;
}

interface CatalogDistributionRow {
  multiDistrib: MultiDistribEntity;
  distribution: DistributionEntity | null;
  ordersCount: number;
  lock: CatalogDistributionLock | null;
}

const isClassic = ({ type }: CatalogEntity): boolean => type === CatalogType.TYPE_CONSTORDERS;

/**
 * Each date costs something to the members: none is added without their consent.
 * A minimum over the duration of the contract does not change with a new date.
 */
const hasCommittedDates = (catalog: CatalogEntity): boolean => isClassic(catalog) || catalog.distribMinOrdersTotal > 0;

const isPast = ({ raw_distribStartDate }: MultiDistribEntity): boolean =>
  // the database has the time of Paris
  raw_distribStartDate < utcToZonedTime(new Date(), TZ_PARIS);

const listFirst = (values: string[], limit: number): string =>
  values.slice(0, limit).join(', ') + (values.length > limit ? '…' : '');

const isValidDate = (date: Date | null | undefined): date is Date =>
  !!date && !Number.isNaN(date.getTime());

/** Hours of real time, as camap-hx: the clock may change in between */
const subRealHours = (rawDate: Date, hours: number): Date =>
  utcToZonedTime(subHours(zonedTimeToUtc(rawDate, TZ_PARIS), hours), TZ_PARIS);

/** The delays of the catalog, if any, replace the dates of the general distribution. */
const getOrderDates = (
  catalog: CatalogEntity,
  { raw_distribStartDate, raw_orderStartDate, raw_orderEndDate }: MultiDistribEntity,
): OrderDates | null => {
  const hasDates = isValidDate(raw_orderStartDate) && isValidDate(raw_orderEndDate);
  if (!hasDates) return null;
  const { orderStartDaysBeforeDistrib: days, orderEndHoursBeforeDistrib: hours } = catalog;
  return {
    // a classic contract has no opening date: the one of the general distribution fills the column
    start:
      days && !isClassic(catalog)
        ? subRealHours(raw_distribStartDate, days * HOURS_PER_DAY)
        : raw_orderStartDate,
    end: hours ? subRealHours(raw_distribStartDate, hours) : raw_orderEndDate,
  };
};

/**
 * Participation of the vendor of a catalog to the distributions of the group.
 * Same rules as participate() and cancelParticipation() of DistributionService.hx, still used by camap-hx.
 * The access is checked by the resolver.
 */
@Injectable()
export class CatalogDistributionsService {
  constructor(
    @InjectRepository(MultiDistribEntity)
    private readonly multiDistribsRepo: Repository<MultiDistribEntity>,
    private readonly subscriptionSharesService: SubscriptionSharesService,
    private readonly csaSubscriptionsService: CsaSubscriptionsService,
    private readonly volunteersService: VolunteersService,
    private readonly cacheService: CacheService,
  ) {}

  async find(catalog: CatalogEntity): Promise<CatalogDistributions> {
    const state = await this.getState(catalog);
    const rows = await this.getRows(catalog, state);
    const contact = await (await catalog.group).user;
    return {
      catalogId: catalog.id,
      vendorName: (await catalog.vendor).name,
      isClassic: isClassic(catalog),
      hasCommittedDates: hasCommittedDates(catalog),
      catalogMinOrdersTotal: isClassic(catalog) ? 0 : catalog.catalogMinOrdersTotal,
      hasSubscriptions: state.hasSubscriptions,
      alternatingSubscriptionsCount: state.alternatingSubscriptionsCount,
      contact: contact ? { name: formatUserName(contact), email: contact.email } : null,
      distributions: await this.toCatalogDistributions(rows),
    };
  }

  /** All or nothing. A participation already in the requested state is left as is. */
  @Transactional()
  async update(catalog: CatalogEntity, addedIds: number[], removedIds: number[]): Promise<void> {
    const ids = [...new Set([...addedIds, ...removedIds])];
    if (ids.length === 0) return;
    if (ids.length < new Set(addedIds).size + new Set(removedIds).size) {
      throw new BadRequestException('catalogDistributionsInvalid');
    }

    // first, so that the reads below see what a concurrent request has just saved
    await this.multiDistribsRepo
      .createQueryBuilder('m')
      .setLock('pessimistic_write')
      .where('m.id IN (:...ids)', { ids })
      .orderBy('m.id')
      .getMany();
    const { catalogMinOrdersTotal } = await this.multiDistribsRepo.manager.findOneOrFail(CatalogEntity, catalog.id, {
      lock: { mode: 'pessimistic_write' },
    });
    // eslint-disable-next-line no-param-reassign
    catalog.catalogMinOrdersTotal = catalogMinOrdersTotal;

    const state = await this.getState(catalog);
    const rows = await this.getRows(catalog, state);
    const requested = rows.filter(({ multiDistrib }) => ids.includes(multiDistrib.id));
    if (requested.length !== ids.length) throw new BadRequestException('catalogDistributionsInvalid');

    const changed = requested.filter(
      ({ multiDistrib, distribution }) => addedIds.includes(multiDistrib.id) !== !!distribution,
    );
    this.checkNotLocked(changed);
    this.checkTurns(state, rows, removedIds);

    const roles = await this.volunteersService.findRolesFromCatalogId(catalog.id);
    const roleIds = roles.map(({ id }) => id);
    for (const { multiDistrib, distribution } of changed) {
      if (distribution) await this.remove(multiDistrib, distribution, roleIds);
      else await this.add(catalog, multiDistrib, roleIds);
      await this.cacheService.destroy(`${CacheService.PREFIXES.productsExcerpt}${multiDistrib.id}`);
    }
    const removed = changed.flatMap(({ distribution }) => (distribution ? [distribution.id] : []));
    if (removed.length === 0 || !state.hasSubscriptions) return;
    await this.checkNoRefund(state.shares);
    await this.updateSubscriptions(state, removed);
    await this.reduceMinimum(catalog, rows.filter(({ distribution }) => distribution).length, removed.length);
  }

  /** What the members owe is saved, and so are their absences */
  private async updateSubscriptions({ subscriptions, ordersTotals }: CatalogState, removedIds: number[]): Promise<void> {
    for (const subscription of subscriptions) {
      const absentIds = subscription.absentDistribIds?.split(',') ?? [];
      const keptIds = absentIds.filter((id) => !removedIds.includes(Number(id)));
      if (keptIds.length < absentIds.length) {
        await this.multiDistribsRepo.manager.update(CsaSubscriptionEntity, subscription.id, {
          absentDistribIds: keptIds.join(',') || null,
        });
      }
      // the turns of the members who share the payments may change even without any order on the removed dates
      if (subscription.splitPayments || removedIds.some((id) => ordersTotals.get(id)?.has(subscription.id))) {
        await this.csaSubscriptionsService.createOrUpdateTotalOperation(subscription);
      }
    }
  }

  /** In proportion to the remaining dates: the members are not committed to more on each of them */
  private async reduceMinimum(catalog: CatalogEntity, datesCount: number, removedCount: number): Promise<void> {
    if (isClassic(catalog) || !(catalog.catalogMinOrdersTotal > 0) || removedCount >= datesCount) return;
    const catalogMinOrdersTotal = roundPrice(
      (catalog.catalogMinOrdersTotal * (datesCount - removedCount)) / datesCount,
    );
    await this.multiDistribsRepo.manager.update(CatalogEntity, catalog.id, { catalogMinOrdersTotal });
    // eslint-disable-next-line no-param-reassign
    catalog.catalogMinOrdersTotal = catalogMinOrdersTotal;
  }

  /**
   * Nobody may have paid more than their orders because of the removed dates, taken together.
   * Compared once the dates are removed: the turns of a shared subscription change as well.
   */
  private async checkNoRefund(sharesBefore: CatalogState['shares']): Promise<void> {
    const sharesAfter = await this.subscriptionSharesService.getShares([...sharesBefore.keys()]);
    const userIds = [...sharesAfter].flatMap(([subscriptionId, shares]) =>
      shares
        .filter(({ userId, balance }) => {
          const before = sharesBefore.get(subscriptionId)?.find((share) => share.userId === userId);
          return balance > Math.max(before?.balance ?? 0, 0);
        })
        .map(({ userId }) => userId),
    );
    if (userIds.length === 0) return;

    const users = await this.multiDistribsRepo.manager.find(UserEntity, { id: In(userIds) });
    throw new BadRequestException({
      statusCode: HttpStatus.BAD_REQUEST,
      message: 'catalogDistributionsRefund',
      options: { members: listFirst(users.map(formatUserName).sort(), MAX_REFUSED_MEMBERS) },
    });
  }

  private checkNotLocked(rows: CatalogDistributionRow[]): void {
    const locked = rows.filter(({ lock }) => lock);
    if (locked.length === 0) return;

    const dates = locked.map(({ multiDistrib }) => format(multiDistrib.raw_distribStartDate, 'dd/MM/yyyy'));
    throw new BadRequestException({
      // without it, @nestjs/apollo does not send the options
      statusCode: HttpStatus.BAD_REQUEST,
      message: 'catalogDistributionsLocked',
      options: { dates: listFirst(dates, MAX_REFUSED_DATES) },
    });
  }

  /** The turn of each member depends on the number of previous dates: only the last ones can be removed */
  private checkTurns(
    { alternatingSubscriptionsCount }: CatalogState,
    rows: CatalogDistributionRow[],
    removedIds: number[],
  ): void {
    if (alternatingSubscriptionsCount === 0) return;
    const participations = rows.filter(({ distribution }) => distribution).map(({ multiDistrib }) => multiDistrib);
    const removed = participations.filter(({ id }) => removedIds.includes(id));
    const kept = participations.filter(({ id }) => !removedIds.includes(id));
    const isFollowed = removed.some(({ raw_distribStartDate: date }) =>
      kept.some(({ raw_distribStartDate }) => raw_distribStartDate >= date),
    );
    if (isFollowed) throw new BadRequestException('catalogDistributionsTurns');
  }

  private async add(catalog: CatalogEntity, multiDistrib: MultiDistribEntity, roleIds: number[]): Promise<void> {
    const { raw_distribStartDate: start, raw_distribEndDate: end } = multiDistrib;
    const orderDates = getOrderDates(catalog, multiDistrib);
    if (!orderDates) throw new BadRequestException('catalogDistributionsInvalid');

    const { manager } = this.multiDistribsRepo;
    await manager.save(
      manager.create(DistributionEntity, {
        catalogId: catalog.id,
        multiDistribId: multiDistrib.id,
        placeId: multiDistrib.placeId,
        quantities: 1,
        raw_date: start,
        // a distribution ends on the day it starts
        raw_end: set(start, { hours: end.getHours(), minutes: end.getMinutes(), seconds: 0 }),
        raw_orderStartDate: orderDates.start,
        raw_orderEndDate: orderDates.end,
      }),
    );
    await this.saveRoles(multiDistrib, (ids) => [...new Set([...ids, ...roleIds])], roleIds);
  }

  private async remove(
    multiDistrib: MultiDistribEntity,
    { id }: DistributionEntity,
    roleIds: number[],
  ): Promise<void> {
    const { manager } = this.multiDistribsRepo;
    await manager.delete(UserOrderEntity, { distributionId: id, quantity: 0 });
    await manager.delete(DistributionEntity, { id });
    await this.saveRoles(multiDistrib, (ids) => ids.filter((roleId) => !roleIds.includes(roleId)), roleIds);
  }

  private async saveRoles(
    { id, volunteerRolesIds }: MultiDistribEntity,
    change: (ids: number[]) => number[],
    catalogRoleIds: number[],
  ): Promise<void> {
    if (catalogRoleIds.length === 0) return;
    // the column holds text: TypeORM gives strings
    const ids = (volunteerRolesIds ?? []).map(Number).filter(Boolean);
    await this.multiDistribsRepo.update(id, { volunteerRolesIds: change(ids) });
  }

  private async getState(catalog: CatalogEntity): Promise<CatalogState> {
    const { manager } = this.multiDistribsRepo;
    const subscriptions = await manager.find(CsaSubscriptionEntity, {
      where: { catalogId: catalog.id },
    });
    const subscriptionIds = subscriptions.map(({ id }) => id);
    const shares = await this.subscriptionSharesService.getShares(subscriptionIds);
    return {
      shares,
      ordersTotals: await this.subscriptionSharesService.getOrdersTotals(subscriptionIds),
      subscriptions,
      hasSubscriptions: subscriptions.length > 0,
      alternatingSubscriptionsCount: subscriptions.filter(({ userId2 }) => userId2).length,
    };
  }

  /** From the first distribution to the end of the catalog, and the other participations if any */
  private async getRows(catalog: CatalogEntity, state: CatalogState): Promise<CatalogDistributionRow[]> {
    const { manager } = this.multiDistribsRepo;
    const distributions = await manager.find(DistributionEntity, { catalogId: catalog.id });
    const firstDistrib = catalog.firstDistribId
      ? await this.multiDistribsRepo.findOne(catalog.firstDistribId)
      : undefined;
    const from = startOfDay(max([catalog.startDate, firstDistrib?.raw_distribStartDate ?? catalog.startDate]));

    const participationIds = distributions.map(({ multiDistribId }) => multiDistribId);
    const multiDistribs = await this.multiDistribsRepo
      .createQueryBuilder('m')
      .where('m.groupId = :groupId', { groupId: catalog.groupId })
      .andWhere(
        `(m.raw_distribStartDate >= :from AND m.raw_distribStartDate < :to${
          participationIds.length ? ' OR m.id IN (:...participationIds)' : ''
        })`,
        { from, to: addDays(startOfDay(catalog.endDate), 1), participationIds },
      )
      .orderBy('m.raw_distribStartDate')
      .addOrderBy('m.id')
      .getMany();
    const ordersCounts = await this.countOrders(distributions.map(({ id }) => id));

    return multiDistribs.map((multiDistrib) => {
      const distribution = distributions.find((d) => d.multiDistribId === multiDistrib.id) ?? null;
      const ordersCount = distribution ? ordersCounts.get(distribution.id) ?? 0 : 0;
      const lock = distribution
        ? this.getRemovalLock(state, multiDistrib, distribution)
        : this.getAdditionLock(catalog, state, multiDistrib);
      return { multiDistrib, distribution, ordersCount, lock };
    });
  }

  private getAdditionLock(
    catalog: CatalogEntity,
    { hasSubscriptions }: CatalogState,
    multiDistrib: MultiDistribEntity,
  ): CatalogDistributionLock | null {
    if (hasCommittedDates(catalog) && hasSubscriptions) return CatalogDistributionLock.SUBSCRIPTIONS;

    const orderDates = getOrderDates(catalog, multiDistrib);
    if (!orderDates) return CatalogDistributionLock.NO_ORDER_DATES;

    const { start, end } = orderDates;
    if (multiDistrib.raw_distribStartDate < end || (!isClassic(catalog) && start > end)) {
      return CatalogDistributionLock.INVALID_ORDER_DATES;
    }
    return null;
  }

  private getRemovalLock(
    state: CatalogState,
    multiDistrib: MultiDistribEntity,
    { id }: DistributionEntity,
  ): CatalogDistributionLock | null {
    if (isPast(multiDistrib)) return CatalogDistributionLock.PAST;
    // the orders of the subscriptions are deleted along with the participation
    return this.isRefundNeeded(state, id) ? CatalogDistributionLock.REFUND : null;
  }

  /** For this date alone and per subscription: checkNoRefund() has the last word. */
  private isRefundNeeded({ shares, ordersTotals }: CatalogState, distributionId: number): boolean {
    return [...(ordersTotals.get(distributionId) ?? [])].some(([subscriptionId, total]) => {
      const balances = (shares.get(subscriptionId) ?? []).map(({ balance }) => balance);
      return total > 0 && roundPrice(balances.reduce((sum, balance) => sum + balance, total)) > 0;
    });
  }

  /** Members with an order, by distribution */
  async countOrders(distributionIds: number[]): Promise<Map<number, number>> {
    if (distributionIds.length === 0) return new Map();
    const rows = await this.multiDistribsRepo.manager
      .createQueryBuilder(UserOrderEntity, 'o')
      .select('o.distributionId', 'distributionId')
      .addSelect('COUNT(DISTINCT o.userId)', 'total')
      .where('o.distributionId IN (:...distributionIds) AND o.quantity > 0', { distributionIds })
      .groupBy('o.distributionId')
      .getRawMany<{ distributionId: number; total: string }>();
    return new Map(rows.map(({ distributionId, total }) => [distributionId, Number(total)]));
  }

  /**
   * Subscriptions without any basket because of an absence, by distribution.
   * After a merge of distributions, an absence may be for one of the baskets only, and a date may be
   * twice in the absences (Subscription.isAbsentAt() in camap-hx).
   */
  async countAbsences(
    { absentDistribsMaxNb }: CatalogEntity,
    subscriptions: CsaSubscriptionEntity[],
  ): Promise<Map<number, number>> {
    const absences = subscriptions.flatMap(({ id, absentDistribIds }) =>
      [...new Set(parseAbsentDistribIds(absentDistribIds, absentDistribsMaxNb))].map((distributionId) => ({
        subscriptionId: id,
        distributionId,
      })),
    );
    if (absences.length === 0) return new Map();

    const baskets = await this.multiDistribsRepo.manager
      .createQueryBuilder(UserOrderEntity, 'o')
      .select('o.subscriptionId', 'subscriptionId')
      .addSelect('o.distributionId', 'distributionId')
      .distinct(true)
      .where('o.subscriptionId IN (:...subscriptionIds)', {
        subscriptionIds: [...new Set(absences.map(({ subscriptionId }) => subscriptionId))],
      })
      .andWhere('o.distributionId IN (:...distributionIds)', {
        distributionIds: [...new Set(absences.map(({ distributionId }) => distributionId))],
      })
      .andWhere('o.quantity > 0')
      .getRawMany<{ subscriptionId: number; distributionId: number }>();
    const withBasket = new Set(baskets.map((basket) => `${basket.subscriptionId}-${basket.distributionId}`));

    const counts = new Map<number, number>();
    absences
      .filter(({ subscriptionId, distributionId }) => !withBasket.has(`${subscriptionId}-${distributionId}`))
      .forEach(({ distributionId }) => counts.set(distributionId, (counts.get(distributionId) ?? 0) + 1));
    return counts;
  }

  private async toCatalogDistributions(rows: CatalogDistributionRow[]): Promise<CatalogDistribution[]> {
    const placeIds = [...new Set(rows.map(({ multiDistrib }) => multiDistrib.placeId))];
    const places = placeIds.length
      ? await this.multiDistribsRepo.manager.find(PlaceEntity, { id: In(placeIds) })
      : [];
    return rows.map(({ multiDistrib, distribution, ordersCount, lock }) => ({
      multiDistribId: multiDistrib.id,
      distributionId: distribution?.id ?? null,
      start: multiDistrib.distribStartDate,
      end: multiDistrib.distribEndDate,
      placeName: places.find(({ id }) => id === multiDistrib.placeId)?.name ?? '',
      ordersCount,
      lock,
    }));
  }
}
