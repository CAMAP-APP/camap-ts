import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { StockTracking, StockTrackingPerDistribution } from 'camap-common';
import { MoreThan, MoreThanOrEqual, Repository } from 'typeorm';
import { DistributionEntity } from '../../shop/entities/distribution.entity';
import { UserOrderEntity } from '../../shop/entities/user-order.entity';
import { ProductEntity } from '../entities/product.entity';
import { ProductDistributionStockEntity } from '../entities/productDistributionStock.entity';
import {
  computeAvailableStock,
  computeDistribStock,
  DistribStockContext,
  hasStockTracking,
  StockPeriod,
} from '../product-stock';

/** Same limit as camap-hx when listing the distributions of the "intervals" rule */
const MAX_INTERVAL_DISTRIBUTIONS = 999;

/**
 * Stock of a product at a distribution (see product-stock.ts for the rules)
 */
@Injectable()
export class ProductStockService {
  constructor(
    @InjectRepository(UserOrderEntity)
    private readonly userOrdersRepo: Repository<UserOrderEntity>,
    @InjectRepository(ProductDistributionStockEntity)
    private readonly stockPeriodsRepo: Repository<ProductDistributionStockEntity>,
    @InjectRepository(DistributionEntity)
    private readonly distributionsRepo: Repository<DistributionEntity>,
  ) {}

  /**
   * Remaining stock of the product at this distribution, >= 0.
   * @returns null when the product stock is not tracked (unlimited)
   */
  async getAvailableStock(
    product: ProductEntity,
    distribution: DistributionEntity,
  ): Promise<number | null> {
    if (product.stock === null || !hasStockTracking(product)) return null;
    const distribStock = await this.getDistribStock(product, distribution);
    const orderedQuantities = await this.findOrderedQuantities(product, distribution);
    return computeAvailableStock(product, distribStock, orderedQuantities);
  }

  /**
   * Initial stock of the product at this distribution, before orders are deducted.
   * @returns null when the product stock is not tracked
   */
  async getDistribStock(
    product: ProductEntity,
    distribution: DistributionEntity,
  ): Promise<number | null> {
    if (!hasStockTracking(product)) return null;
    if (!distribution.date) {
      throw new Error(`Distribution ${distribution.id} has no date`);
    }
    const context = await this.findDistribStockContext(product);
    return computeDistribStock(product, { id: distribution.id, date: distribution.date }, context);
  }

  private async findOrderedQuantities(
    product: ProductEntity,
    distribution: DistributionEntity,
  ): Promise<number[]> {
    // a global stock is decremented by every order, a per distribution stock only by its orders
    const where =
      product.stockTracking === StockTracking.Global
        ? { productId: product.id, quantity: MoreThan(0) }
        : { productId: product.id, distributionId: distribution.id, quantity: MoreThan(0) };
    const orders = await this.userOrdersRepo.find({ where, select: ['id', 'quantity'] });
    return orders.map((order) => order.quantity);
  }

  private async findDistribStockContext(product: ProductEntity): Promise<DistribStockContext> {
    const emptyContext: DistribStockContext = { periods: [], distributionIdsFromFirstPeriodStart: [] };
    if (product.stockTracking !== StockTracking.PerDistribution) return emptyContext;
    const usesPeriods =
      product.stockTrackingPerDistrib === StockTrackingPerDistribution.Intervals ||
      product.stockTrackingPerDistrib === StockTrackingPerDistribution.PerPeriod;
    if (!usesPeriods) return emptyContext;

    const periodEntities = await this.stockPeriodsRepo.find({
      where: { productId: product.id },
      order: { id: 'ASC' },
    });
    const periods = await Promise.all(periodEntities.map((period) => this.toStockPeriod(period)));
    if (product.stockTrackingPerDistrib !== StockTrackingPerDistribution.Intervals || !periodEntities.length) {
      return { periods, distributionIdsFromFirstPeriodStart: [] };
    }

    const firstPeriodStart = await periodEntities[0].startDistribution;
    const distributions = await this.distributionsRepo.find({
      where: { catalogId: product.catalogId, raw_date: MoreThanOrEqual(firstPeriodStart.raw_date) },
      order: { raw_date: 'ASC' },
      select: ['id', 'raw_date'],
      take: MAX_INTERVAL_DISTRIBUTIONS,
    });
    return { periods, distributionIdsFromFirstPeriodStart: distributions.map((d) => d.id) };
  }

  private async toStockPeriod(period: ProductDistributionStockEntity): Promise<StockPeriod> {
    const [startDistribution, endDistribution] = await Promise.all([
      period.startDistribution,
      period.endDistribution,
    ]);
    return {
      stockPerDistribution: period.stockPerDistribution,
      frequencyRatio: period.frequencyRatio,
      startDistributionDate: startDistribution?.date ?? null,
      endDistributionDate: endDistribution?.date ?? null,
    };
  }
}
