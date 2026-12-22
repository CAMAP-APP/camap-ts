import { Injectable, Logger } from '@nestjs/common';
import { InjectConnection, InjectRepository } from '@nestjs/typeorm';
import { Connection, Repository } from 'typeorm';
import { Propagation, Transactional } from 'typeorm-transactional-cls-hooked';
import { hasFlag } from '../../common/haxeCompat';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { CsaSubscriptionsService } from '../../groups/services/csa-subscriptions.service';
import { DistributionEntity } from '../../shop/entities/distribution.entity';
import { UserOrderEntity } from '../../shop/entities/user-order.entity';
import { canHaveFloatQuantity, UserOrdersService } from '../../shop/services/user-orders.service';
import { ErrorEntity } from '../../tools/models/error.entity';
import { CatalogEntity, CatalogFlags } from '../../vendors/entities/catalog.entity';
import { ProductEntity } from '../../vendors/entities/product.entity';
import { ProductStockService } from '../../vendors/services/product-stock.service';
import {
  AppliedDefaultOrder,
  capQuantityToStock,
  DefaultOrderLine,
  getAdjustedOrders,
  getLastHourRange,
  parseAbsentDistribIds,
  parseDefaultOrders,
  sumOrderedQuantitiesByProduct,
  toReproducedQuantity,
} from '../default-orders';
import { DefaultOrdersNotificationsService } from './default-orders-notifications.service';

/** MySQL named lock: only one run of the job at a time, whatever the number of API instances */
const JOB_LOCK_NAME = 'camap_default_orders';

export interface DefaultOrdersRunSummary {
  /** false when another run was in progress: nothing was done */
  executed: boolean;
  distributions: number;
  /** subscriptions without order at a distribution, not absent */
  subscriptions: number;
  /** subscriptions that got an order in the meantime: nothing done */
  alreadyOrdered: number;
  /** subscriptions with at least one ordered product */
  applied: number;
  /** subscriptions ordered below their default order for lack of stock */
  adjusted: number;
  /** subscriptions with nothing to order (empty default order and no previous order, or nothing available) */
  nothingOrdered: number;
  /** subscriptions with an empty default order whose previous order was reproduced (also counted as applied, adjusted or nothingOrdered) */
  previousOrderReproduced: number;
  /** subscriptions of a disabled vendor: nothing ordered, the coordinator is notified */
  vendorDisabled: number;
  /** subscriptions in error: nothing recorded for them */
  errors: number;
}

type OrderedOutcome = 'applied' | 'adjusted' | 'nothingOrdered';

interface SubscriptionOutcome {
  outcome: OrderedOutcome | 'alreadyOrdered';
  /** the default order was empty and the previous order was reproduced */
  previousOrderReproduced: boolean;
}

const getOrderedOutcome = (appliedOrders: AppliedDefaultOrder[]): OrderedOutcome => {
  if (!appliedOrders.some((order) => order.ordered > 0)) return 'nothingOrdered';
  return getAdjustedOrders(appliedOrders).length ? 'adjusted' : 'applied';
};

/** Lines to order at a distribution, and where they come from */
interface OrderSource {
  lines: DefaultOrderLine[];
  /** set when the default order is empty: the distribution whose orders are reproduced */
  reproducedDistribution: DistributionEntity | null;
}

/**
 * Default orders of the CSA variable contracts with a minimum per distribution (formerly in camap-hx Cron.hx).
 *
 * When the orders of a distribution close, every subscription without order at this distribution
 * (and not absent) gets its default order:
 * - when the stock is not sufficient, the available quantity is ordered (partial order),
 *   a sold out product is not ordered; a disabled product is ordered anyway;
 * - when the default order is empty, the orders of the closest previous distribution of the subscription
 *   (by distribution date) are reproduced; nothing is ordered when there is none;
 * - nothing is ordered when the vendor is disabled;
 * - each subscription is processed in its own transaction: an error rolls back this subscription only,
 *   is logged (Error table) and the next subscriptions are processed;
 * - the subscription total operation (debit) and the member balance are updated;
 * - the member and the coordinator are notified (see DefaultOrdersNotificationsService).
 *
 * Must run before the camap-hx hourly cron, which sends the digests and the orders lists to the vendors.
 */
@Injectable()
export class DefaultOrdersService {
  private readonly logger = new Logger(DefaultOrdersService.name);

  constructor(
    @InjectConnection()
    private readonly connection: Connection,
    @InjectRepository(DistributionEntity)
    private readonly distributionsRepo: Repository<DistributionEntity>,
    @InjectRepository(CsaSubscriptionEntity)
    private readonly subscriptionsRepo: Repository<CsaSubscriptionEntity>,
    @InjectRepository(UserOrderEntity)
    private readonly userOrdersRepo: Repository<UserOrderEntity>,
    @InjectRepository(ProductEntity)
    private readonly productsRepo: Repository<ProductEntity>,
    @InjectRepository(ErrorEntity)
    private readonly errorsRepo: Repository<ErrorEntity>,
    private readonly userOrdersService: UserOrdersService,
    private readonly productStockService: ProductStockService,
    private readonly csaSubscriptionsService: CsaSubscriptionsService,
    private readonly notificationsService: DefaultOrdersNotificationsService,
  ) {}

  /**
   * Applies the default orders to the distributions whose orders closed during the previous hour
   * @param now the current date, or a simulated one
   */
  async run(now: Date): Promise<DefaultOrdersRunSummary> {
    const summary: DefaultOrdersRunSummary = {
      executed: false,
      distributions: 0,
      subscriptions: 0,
      alreadyOrdered: 0,
      applied: 0,
      adjusted: 0,
      nothingOrdered: 0,
      previousOrderReproduced: 0,
      vendorDisabled: 0,
      errors: 0,
    };
    const queryRunner = this.connection.createQueryRunner();
    await queryRunner.connect();
    try {
      const [{ locked }] = await queryRunner.query('SELECT GET_LOCK(?, 0) AS locked', [JOB_LOCK_NAME]);
      if (Number(locked) !== 1) {
        this.logger.warn('Default orders: another run is in progress, skipped');
        return summary;
      }
      try {
        await this.processDistributions(now, summary);
        summary.executed = true;
      } finally {
        await queryRunner.query('SELECT RELEASE_LOCK(?)', [JOB_LOCK_NAME]);
      }
    } finally {
      await queryRunner.release();
    }
    this.logger.log(`Default orders: ${JSON.stringify(summary)}`);
    return summary;
  }

  private async processDistributions(now: Date, summary: DefaultOrdersRunSummary): Promise<void> {
    const distributions = await this.findClosedDistributions(now);
    summary.distributions = distributions.length;
    for (const distribution of distributions) {
      const catalog = await distribution.catalog;
      const subscriptions = await this.findSubscriptionsWithoutOrder(distribution, catalog);
      summary.subscriptions += subscriptions.length;
      if (!subscriptions.length) continue;

      const vendor = await catalog.vendor;
      if (vendor.disabled !== null) {
        summary.vendorDisabled += subscriptions.length;
        await this.notifyDisabledVendorSafely(catalog, distribution, vendor.name, subscriptions);
        continue;
      }
      for (const subscription of subscriptions) {
        const result = await this.applyDefaultOrdersSafely(subscription, catalog, distribution);
        if (result === null) {
          summary.errors += 1;
          continue;
        }
        summary[result.outcome] += 1;
        if (result.previousOrderReproduced) summary.previousOrderReproduced += 1;
      }
    }
  }

  /**
   * Distributions of catalogs with a minimum per distribution whose orders closed during the previous hour
   */
  private findClosedDistributions(now: Date): Promise<DistributionEntity[]> {
    const { from, to } = getLastHourRange(now);
    return this.distributionsRepo
      .createQueryBuilder('distribution')
      .innerJoin(CatalogEntity, 'catalog', 'catalog.id = distribution.catalogId')
      .where('catalog.distribMinOrdersTotal > 0')
      .andWhere('distribution.raw_orderEndDate >= :from AND distribution.raw_orderEndDate < :to', { from, to })
      .orderBy('distribution.id', 'ASC')
      .getMany();
  }

  /**
   * Subscriptions active at the distribution, not absent and without order at this distribution,
   * in creation order (same priority as camap-hx when the stock is not sufficient)
   */
  private async findSubscriptionsWithoutOrder(
    distribution: DistributionEntity,
    catalog: CatalogEntity,
  ): Promise<CsaSubscriptionEntity[]> {
    const subscriptions = await this.subscriptionsRepo
      .createQueryBuilder('subscription')
      .where('subscription.catalogId = :catalogId', { catalogId: catalog.id })
      .andWhere('subscription.startDate <= :date AND subscription.endDate >= :date', { date: distribution.raw_date })
      .andWhere(
        (qb) =>
          `NOT EXISTS ${qb
            .subQuery()
            .select('1')
            .from(UserOrderEntity, 'userOrder')
            .where('userOrder.subscriptionId = subscription.id')
            .andWhere('userOrder.distributionId = :distributionId')
            .getQuery()}`,
        { distributionId: distribution.id },
      )
      .orderBy('subscription.id', 'ASC')
      .getMany();
    return subscriptions.filter(
      (subscription) =>
        !parseAbsentDistribIds(subscription.absentDistribIds, catalog.absentDistribsMaxNb).includes(distribution.id),
    );
  }

  private async notifyDisabledVendorSafely(
    catalog: CatalogEntity,
    distribution: DistributionEntity,
    vendorName: string,
    subscriptions: CsaSubscriptionEntity[],
  ): Promise<void> {
    try {
      const members = await Promise.all(subscriptions.map((subscription) => subscription.user));
      await this.notificationsService.notifyCoordinatorOfDisabledVendor(catalog, distribution, vendorName, members);
    } catch (error) {
      await this.logFailure(
        `Producteur désactivé : notification du coordinateur impossible (distribution #${distribution.id})`,
        null,
        error,
      );
    }
  }

  /**
   * @returns the outcome, or null when the subscription failed (logged, nothing recorded)
   */
  private async applyDefaultOrdersSafely(
    subscription: CsaSubscriptionEntity,
    catalog: CatalogEntity,
    distribution: DistributionEntity,
  ): Promise<SubscriptionOutcome | null> {
    try {
      return await this.applyDefaultOrders(subscription, catalog, distribution);
    } catch (error) {
      await this.logFailure(
        `Commande par défaut non appliquée (souscription #${subscription.id}, distribution #${distribution.id})`,
        subscription.userId,
        error,
      );
      return null;
    }
  }

  /**
   * Applies the default order of one subscription, in its own transaction
   */
  @Transactional({ propagation: Propagation.REQUIRES_NEW })
  async applyDefaultOrders(
    subscription: CsaSubscriptionEntity,
    catalog: CatalogEntity,
    distribution: DistributionEntity,
  ): Promise<SubscriptionOutcome> {
    // the member may have ordered since the subscriptions were listed
    const existingOrders = await this.userOrdersRepo.count({
      subscriptionId: subscription.id,
      distributionId: distribution.id,
    });
    if (existingOrders > 0) return { outcome: 'alreadyOrdered', previousOrderReproduced: false };

    const { lines, reproducedDistribution } = await this.getOrderSource(subscription, distribution);
    const appliedOrders: AppliedDefaultOrder[] = [];
    for (const line of lines) {
      const appliedOrder = await this.applyDefaultOrderLine(subscription, catalog, distribution, line);
      if (appliedOrder) appliedOrders.push(appliedOrder);
    }
    await this.csaSubscriptionsService.createOrUpdateTotalOperation(subscription);

    const member = await subscription.user;
    await this.notificationsService.notify(
      { subscription, member, catalog, distribution, reproducedDistribution },
      appliedOrders,
    );

    return { outcome: getOrderedOutcome(appliedOrders), previousOrderReproduced: reproducedDistribution !== null };
  }

  /**
   * The default order; when it is empty, the orders of the closest previous distribution of the subscription
   * (by distribution date) that has orders. The reproduced orders don't become the default order.
   */
  private async getOrderSource(
    subscription: CsaSubscriptionEntity,
    distribution: DistributionEntity,
  ): Promise<OrderSource> {
    const defaultOrderLines = parseDefaultOrders(subscription.defaultOrders);
    if (defaultOrderLines.length) return { lines: defaultOrderLines, reproducedDistribution: null };

    const previousDistribution = await this.findPreviousOrderedDistribution(subscription, distribution);
    if (!previousDistribution) return { lines: [], reproducedDistribution: null };

    const previousOrders = await this.userOrdersRepo.find({
      where: { subscriptionId: subscription.id, distributionId: previousDistribution.id },
      order: { id: 'ASC' },
    });
    const productIds = [...new Set(previousOrders.map((order) => order.productId))];
    const products = new Map(
      (await this.productsRepo.findByIds(productIds)).map((product): [number, ProductEntity] => [product.id, product]),
    );
    const reproducedOrders = previousOrders.map(({ productId, quantity }) => {
      const product = products.get(productId);
      // a product that does not exist anymore is ignored when ordering
      return { productId, quantity: product ? toReproducedQuantity(quantity, product) : quantity };
    });
    return { lines: sumOrderedQuantitiesByProduct(reproducedOrders), reproducedDistribution: previousDistribution };
  }

  /**
   * Closest distribution before the given one (by distribution date) where the subscription ordered something
   */
  private async findPreviousOrderedDistribution(
    subscription: CsaSubscriptionEntity,
    distribution: DistributionEntity,
  ): Promise<DistributionEntity | undefined> {
    return this.distributionsRepo
      .createQueryBuilder('distribution')
      .where('distribution.raw_date < :date', { date: distribution.raw_date })
      .andWhere(
        (qb) =>
          `EXISTS ${qb
            .subQuery()
            .select('1')
            .from(UserOrderEntity, 'userOrder')
            .where('userOrder.distributionId = distribution.id')
            .andWhere('userOrder.subscriptionId = :subscriptionId')
            .andWhere('userOrder.quantity > 0')
            .getQuery()}`,
        { subscriptionId: subscription.id },
      )
      .orderBy('distribution.raw_date', 'DESC')
      .addOrderBy('distribution.id', 'DESC')
      .getOne();
  }

  /**
   * Orders one product of the default order, within the available stock
   * @returns null when the product does not exist anymore or is not in the catalog (ignored, like camap-hx)
   */
  private async applyDefaultOrderLine(
    subscription: CsaSubscriptionEntity,
    catalog: CatalogEntity,
    distribution: DistributionEntity,
    line: DefaultOrderLine,
  ): Promise<AppliedDefaultOrder | null> {
    // locked until the end of the transaction: the available stock can't change before the order is recorded
    const product = await this.productsRepo.findOne(line.productId, { lock: { mode: 'pessimistic_write' } });
    if (!product || product.catalogId !== catalog.id) {
      this.logger.warn(`Default orders: product ${line.productId} of subscription ${subscription.id} ignored`);
      return null;
    }

    const availableStock = hasFlag(CatalogFlags.StockManagement, catalog.flags)
      ? await this.productStockService.getAvailableStock(product, distribution)
      : null;
    const wholeUnitsOnly = product.multiWeight || !canHaveFloatQuantity(product);
    const quantity = capQuantityToStock(line.quantity, availableStock, wholeUnitsOnly);
    if (quantity > 0) {
      await this.userOrdersService.createSubscriptionOrder({ subscription, product, distribution, quantity });
    }
    return {
      productId: product.id,
      productName: product.name,
      productPrice: product.price,
      productActive: product.active,
      requested: line.quantity,
      ordered: quantity,
    };
  }

  /** Logs an error and saves it in the Error table */
  private async logFailure(context: string, userId: number | null, error: unknown): Promise<void> {
    const description = error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error);
    const message = `${context} : ${description}`;
    this.logger.error(message);
    try {
      await this.errorsRepo.save(
        this.errorsRepo.create({ date: new Date(), url: 'default-orders', uid: userId, error: message }),
      );
    } catch (logError) {
      this.logger.error(`Default orders: the error could not be saved in the Error table: ${String(logError)}`);
    }
  }
}
