import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { arePaymentsClosed, formatUserName, roundPrice } from 'camap-common';
import { addDays, startOfDay, subDays } from 'date-fns';
import { utcToZonedTime } from 'date-fns-tz';
import { In, Repository } from 'typeorm';
import { TZ_PARIS } from '../../common/constants';
import { parseAbsentDistribIds } from '../../default-orders/default-orders';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { UserGroupsService } from '../../groups/services/user-groups.service';
import { hasAbsencesManagement } from '../../groups/subscription-contract/subscription-contract.builder';
import { VolunteersService } from '../../groups/services/volunteers.service';
import {
  SubscriptionShare,
  SubscriptionSharesService,
} from '../../payments/services/subscription-shares.service';
import { toDay } from '../../payments/utils/to-day';
import { UserEntity } from '../../users/models/user.entity';
import { CatalogType } from '../../vendors/catalog.interface';
import { CatalogEntity } from '../../vendors/entities/catalog.entity';
import { ProductEntity } from '../../vendors/entities/product.entity';
import { DistributionEntity } from '../entities/distribution.entity';
import { MultiDistribEntity } from '../entities/multi-distrib.entity';
import {
  CatalogSummary,
  CatalogSummaryDistribution,
  CatalogSummaryPayments,
  CatalogSummaryVacancy,
} from '../types/catalog-summary.type';
import { CatalogDistributionsService } from './catalog-distributions.service';

/** The unpaid subscriptions are reported from this number of days before the end of the contract */
const OVERDUE_DAYS_BEFORE_END = 30;

interface Participation {
  distribution: DistributionEntity;
  multiDistrib: MultiDistribEntity;
}

const sumBalances = (shares: SubscriptionShare[]): number =>
  roundPrice(shares.reduce((sum, { balance }) => sum + Math.abs(balance), 0));

const isClassic = ({ type }: CatalogEntity): boolean => type === CatalogType.TYPE_CONSTORDERS;

/** Where a catalog stands. The access is checked by the resolver. */
@Injectable()
export class CatalogSummaryService {
  constructor(
    @InjectRepository(DistributionEntity)
    private readonly distributionsRepo: Repository<DistributionEntity>,
    private readonly catalogDistributionsService: CatalogDistributionsService,
    private readonly subscriptionSharesService: SubscriptionSharesService,
    private readonly userGroupsService: UserGroupsService,
    private readonly volunteersService: VolunteersService,
  ) {}

  async find(catalog: CatalogEntity, currentUser: UserEntity): Promise<CatalogSummary> {
    const now = new Date();
    // the database has the time of Paris
    const rawNow = utcToZonedTime(now, TZ_PARIS);
    const { manager } = this.distributionsRepo;
    const subscriptions = await manager.find(CsaSubscriptionEntity, { where: { catalogId: catalog.id } });
    const subscriptionIds = subscriptions.map(({ id }) => id);

    const participations = await this.getParticipations(catalog);
    const upcoming = participations.filter(({ multiDistrib }) => multiDistrib.raw_distribEndDate >= rawNow);
    const vendor = await catalog.vendor;
    const contact = await catalog.user;

    return {
      catalogId: catalog.id,
      isClassic: isClassic(catalog),
      startDate: toDay(catalog.startDate),
      endDate: toDay(catalog.endDate),
      isEnded: addDays(startOfDay(catalog.endDate), 1) <= rawNow,
      distribMinOrdersTotal: isClassic(catalog) ? 0 : catalog.distribMinOrdersTotal,
      catalogMinOrdersTotal: isClassic(catalog) ? 0 : catalog.catalogMinOrdersTotal,
      absences: hasAbsencesManagement(catalog)
        ? {
            maxCount: catalog.absentDistribsMaxNb,
            startDate: toDay(catalog.absencesStartDate),
            endDate: toDay(catalog.absencesEndDate),
          }
        : null,
      contact: contact
        ? { name: formatUserName(contact), email: contact.email || null, phone: contact.phone || null }
        : null,
      contactMemberId: contact && (await this.hasMemberPage(catalog, contact, currentUser)) ? contact.id : null,
      vendor: { name: vendor.name, email: vendor.email || null, phone: vendor.phone || null },
      vendorPageId: vendor.raw_disabled === null ? vendor.id : null,
      activeProductsCount: await manager.count(ProductEntity, { where: { catalogId: catalog.id, active: true } }),
      distributionsCount: participations.length,
      pastDistributionsCount: participations.length - upcoming.length,
      nextDistribution: upcoming.length ? await this.getDistribution(catalog, upcoming[0], subscriptions) : null,
      subscriptionsCount: subscriptions.length,
      alternatingSubscriptionsCount: subscriptions.filter(({ userId2 }) => userId2).length,
      payments: await this.getPayments(catalog, subscriptionIds, now),
      vacancies: await this.getVacancies(catalog, upcoming, rawNow),
    };
  }

  /** Same rule as /member/view of camap-hx: for those who manage the members, and for a member of the group */
  private async hasMemberPage(
    { groupId }: CatalogEntity,
    contact: UserEntity,
    currentUser: UserEntity,
  ): Promise<boolean> {
    if (!(await this.userGroupsService.canManageMembers(currentUser, groupId))) return false;
    return !!(await this.userGroupsService.get(contact, groupId));
  }

  private async getParticipations({ id }: CatalogEntity): Promise<Participation[]> {
    const { manager } = this.distributionsRepo;
    const distributions = await this.distributionsRepo.find({ catalogId: id });
    if (distributions.length === 0) return [];
    const multiDistribs = await manager.find(MultiDistribEntity, {
      where: { id: In(distributions.map(({ multiDistribId }) => multiDistribId)) },
      order: { raw_distribStartDate: 'ASC', id: 'ASC' },
    });
    return multiDistribs.flatMap((multiDistrib) =>
      distributions
        .filter(({ multiDistribId }) => multiDistribId === multiDistrib.id)
        .map((distribution) => ({ distribution, multiDistrib })),
    );
  }

  private async getDistribution(
    catalog: CatalogEntity,
    { distribution, multiDistrib }: Participation,
    subscriptions: CsaSubscriptionEntity[],
  ): Promise<CatalogSummaryDistribution> {
    const { id, raw_orderEndDate, orderEndDate } = distribution;
    const ordersCounts = await this.catalogDistributionsService.countOrders([id]);
    const ordersTotals = await this.subscriptionSharesService.getOrdersTotals(
      subscriptions.map((subscription) => subscription.id),
      id,
    );
    const totals = [...(ordersTotals.get(id)?.values() ?? [])];
    return {
      distributionId: id,
      start: multiDistrib.distribStartDate,
      end: multiDistrib.distribEndDate,
      placeName: (await multiDistrib.place)?.name ?? '',
      ordersCount: ordersCounts.get(id) ?? 0,
      ordersTotal: roundPrice(totals.reduce((sum, total) => sum + total, 0)),
      absencesCount: subscriptions.filter(({ absentDistribIds }) =>
        parseAbsentDistribIds(absentDistribIds, catalog.absentDistribsMaxNb).includes(id),
      ).length,
      orderEnd: !isClassic(catalog) && raw_orderEndDate ? orderEndDate : null,
    };
  }

  private async getPayments(
    catalog: CatalogEntity,
    subscriptionIds: number[],
    now: Date,
  ): Promise<CatalogSummaryPayments> {
    const shares = [...(await this.subscriptionSharesService.getShares(subscriptionIds)).values()].flat();
    const debts = shares.filter(({ balance }) => balance < 0);
    const areClosed = arePaymentsClosed(catalog, now);
    const overdueFrom = subDays(startOfDay(catalog.endDate), OVERDUE_DAYS_BEFORE_END);
    return {
      ordersTotal: roundPrice(shares.reduce((sum, { ordersTotal }) => sum + ordersTotal, 0)),
      paymentsTotal: roundPrice(shares.reduce((sum, { paymentsTotal }) => sum + paymentsTotal, 0)),
      dueTotal: sumBalances(debts),
      overpaidTotal: sumBalances(shares.filter(({ balance }) => balance > 0)),
      debtorsCount: new Set(debts.map(({ userId }) => userId)).size,
      areClosed,
      isOverdue: !areClosed && debts.length > 0 && overdueFrom <= utcToZonedTime(now, TZ_PARIS),
    };
  }

  /**
   * Reported from the day the group asks its members for volunteers by email, once they can register.
   * Roles of this catalog and general ones: those of the other catalogs are left to their own managers.
   */
  private async getVacancies(
    catalog: CatalogEntity,
    upcoming: Participation[],
    rawNow: Date,
  ): Promise<CatalogSummaryVacancy[]> {
    const { vacantVolunteerRolesMailDaysBeforeDutyPeriod, daysBeforeDutyPeriodsOpen } = await catalog.group;
    const limit = addDays(rawNow, Math.min(vacantVolunteerRolesMailDaysBeforeDutyPeriod, daysBeforeDutyPeriodsOpen));
    const multiDistribs = upcoming
      .map(({ multiDistrib }) => multiDistrib)
      .filter(({ raw_distribStartDate }) => raw_distribStartDate > rawNow && raw_distribStartDate <= limit);
    if (multiDistribs.length === 0) return [];

    // the column holds text: TypeORM gives strings
    const getRoleIds = ({ volunteerRolesIds }: MultiDistribEntity) => (volunteerRolesIds ?? []).map(Number);
    const roles = (await this.volunteersService.findRolesFromIds(multiDistribs.flatMap(getRoleIds))).filter(
      ({ catalogId }) => catalogId === null || catalogId === catalog.id,
    );
    const volunteers = await this.volunteersService.findByMultiDistribs(multiDistribs.map(({ id }) => id));

    return multiDistribs
      .map((multiDistrib) => {
        const roleIds = getRoleIds(multiDistrib);
        const isVacant = (roleId: number) =>
          roleIds.includes(roleId) &&
          !volunteers.some((v) => v.multiDistribId === multiDistrib.id && v.volunteerRoleId === roleId);
        return {
          multiDistribId: multiDistrib.id,
          start: multiDistrib.distribStartDate,
          roleNames: roles
            .filter(({ id }) => isVacant(id))
            .map(({ name }) => name)
            .sort((a, b) => a.localeCompare(b, 'fr')),
        };
      })
      .filter(({ roleNames }) => roleNames.length > 0);
  }
}
