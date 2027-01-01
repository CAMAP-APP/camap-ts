import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { roundPrice } from 'camap-common';
import { utcToZonedTime } from 'date-fns-tz';
import { Repository } from 'typeorm';
import { TZ_PARIS } from '../../common/constants';
import { parseAbsentDistribIds } from '../../default-orders/default-orders';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { ProductOrdersTotal, SubscriptionSharesService } from '../../payments/services/subscription-shares.service';
import { CatalogEntity } from '../../vendors/entities/catalog.entity';
import { ProductEntity } from '../../vendors/entities/product.entity';
import { CatalogStats, CatalogStatsDistribution, CatalogStatsProduct } from '../types/catalog-stats.type';
import { CatalogDistributionsService } from './catalog-distributions.service';
import { CatalogSummaryService, isClassic } from './catalog-summary.service';

const NO_ORDER: Omit<ProductOrdersTotal, 'productId'> = {
  quantity: 0,
  distributedQuantity: 0,
  ordersTotal: 0,
  subscriptionsCount: 0,
  distributionsCount: 0,
};

const sumPrices = (prices: number[]): number => roundPrice(prices.reduce((sum, price) => sum + price, 0));

/** The sums of weights have floating point errors */
const roundQuantity = (quantity: number): number => Math.round(quantity * 1000) / 1000;

/** What has been ordered in a catalog. The access is checked by the resolver. */
@Injectable()
export class CatalogStatsService {
  constructor(
    @InjectRepository(ProductEntity)
    private readonly productsRepo: Repository<ProductEntity>,
    private readonly catalogDistributionsService: CatalogDistributionsService,
    private readonly catalogSummaryService: CatalogSummaryService,
    private readonly subscriptionSharesService: SubscriptionSharesService,
  ) {}

  async find(catalog: CatalogEntity): Promise<CatalogStats> {
    const subscriptions = await this.productsRepo.manager.find(CsaSubscriptionEntity, {
      where: { catalogId: catalog.id },
    });
    const subscriptionIds = subscriptions.map(({ id }) => id);
    const distributions = await this.getDistributions(catalog, subscriptions);
    const pastDistributions = distributions.filter(({ isPast }) => isPast);

    return {
      catalogId: catalog.id,
      catalogName: catalog.name,
      isClassic: isClassic(catalog),
      ordersTotal: sumPrices(distributions.map(({ ordersTotal }) => ordersTotal)),
      distributedTotal: sumPrices(pastDistributions.map(({ ordersTotal }) => ordersTotal)),
      membersCount: new Set(
        subscriptions.flatMap(({ userId, userId2 }) => (userId2 === null ? [userId] : [userId, userId2])),
      ).size,
      subscriptionsCount: subscriptions.length,
      products: await this.getProducts(
        catalog,
        subscriptionIds,
        pastDistributions.map(({ distributionId }) => distributionId),
      ),
      distributions,
    };
  }

  private async getDistributions(
    catalog: CatalogEntity,
    subscriptions: CsaSubscriptionEntity[],
  ): Promise<CatalogStatsDistribution[]> {
    // the database has the time of Paris
    const rawNow = utcToZonedTime(new Date(), TZ_PARIS);
    const participations = await this.catalogSummaryService.getParticipations(catalog);
    const ordersCounts = await this.catalogDistributionsService.countOrders(
      participations.map(({ distribution }) => distribution.id),
    );
    const ordersTotals = await this.subscriptionSharesService.getOrdersTotals(subscriptions.map(({ id }) => id));
    const absentDistribIds = subscriptions.flatMap((subscription) =>
      parseAbsentDistribIds(subscription.absentDistribIds, catalog.absentDistribsMaxNb),
    );

    return participations.map(({ distribution: { id }, multiDistrib }) => ({
      distributionId: id,
      start: multiDistrib.distribStartDate,
      isPast: multiDistrib.raw_distribEndDate < rawNow,
      ordersCount: ordersCounts.get(id) ?? 0,
      ordersTotal: sumPrices([...(ordersTotals.get(id)?.values() ?? [])]),
      absencesCount: absentDistribIds.filter((absentDistribId) => absentDistribId === id).length,
    }));
  }

  private async getProducts(
    { id: catalogId }: CatalogEntity,
    subscriptionIds: number[],
    pastDistributionIds: number[],
  ): Promise<CatalogStatsProduct[]> {
    const products = await this.productsRepo.find({ where: { catalogId } });
    const totals = await this.subscriptionSharesService.getProductsTotals(subscriptionIds, pastDistributionIds);

    return products
      .filter(({ id, active }) => active || totals.has(id))
      .map((product): CatalogStatsProduct => {
        const { quantity, distributedQuantity, ordersTotal, subscriptionsCount, distributionsCount } =
          totals.get(product.id) ?? NO_ORDER;
        const isMeasured = !!(product.bulk || product.variablePrice || product.multiWeight);
        // a measured product is ordered by multiples of its packaging
        const factor = isMeasured ? product.qt || 1 : 1;
        return {
          productId: product.id,
          name: product.name,
          ref: product.ref || null,
          qt: product.qt,
          unitType: product.unitType,
          isMeasured,
          active: !!product.active,
          quantity: roundQuantity(quantity * factor),
          distributedQuantity: roundQuantity(distributedQuantity * factor),
          ordersTotal,
          subscriptionsCount,
          distributionsCount,
        };
      })
      .sort((a, b) => b.ordersTotal - a.ordersTotal || a.name.localeCompare(b.name, 'fr'));
  }
}
