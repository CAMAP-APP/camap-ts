import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { hasFlag } from '../../common/haxeCompat';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { CatalogEntity, CatalogFlags } from '../../vendors/entities/catalog.entity';
import { ProductEntity } from '../../vendors/entities/product.entity';
import { ProductStockService } from '../../vendors/services/product-stock.service';
import { BasketEntity, BasketStatus } from '../entities/basket.entity';
import { DistributionEntity } from '../entities/distribution.entity';
import { UserOrderEntity } from '../entities/user-order.entity';
import { InsufficientStockError, OrderCreationError } from '../user-orders.errors';

export interface SubscriptionOrderInput {
  subscription: CsaSubscriptionEntity;
  product: ProductEntity;
  distribution: DistributionEntity;
  quantity: number;
}

/**
 * Products with a variable price or sold in bulk can be ordered with a float quantity
 */
export const canHaveFloatQuantity = (product: Pick<ProductEntity, 'variablePrice' | 'bulk'>): boolean =>
  product.variablePrice || product.bulk;

/**
 * A multiweight product counts as 1 regarding the stock, whatever its weight:
 * it is recorded as one order line per unit.
 */
const getMultiWeightLineQuantities = (quantity: number): number[] =>
  quantity > 1 ? Array.from({ length: quantity }, () => 1) : [quantity];

/**
 * Records the orders of the members, ported from camap-hx (service.OrderService.make).
 */
@Injectable()
export class UserOrdersService {
  constructor(
    @InjectRepository(UserOrderEntity)
    private readonly userOrdersRepo: Repository<UserOrderEntity>,
    @InjectRepository(BasketEntity)
    private readonly basketsRepo: Repository<BasketEntity>,
    @InjectRepository(ProductEntity)
    private readonly productsRepo: Repository<ProductEntity>,
    @Inject(forwardRef(() => ProductStockService))
    private readonly productStockService: ProductStockService,
  ) {}

  /**
   * Records an order of a CSA subscription member for a product at a distribution:
   * - the quantity must be > 0, and an integer unless the product has a variable price or is sold in bulk;
   * - a multiweight product is recorded as one line per unit;
   * - otherwise the quantity is added to a previous order of the same product by the same member
   *   at the same distribution, which is replaced;
   * - when the catalog manages stocks, the available stock must be sufficient, else InsufficientStockError.
   * Runs in the caller transaction if any: on error nothing is recorded.
   * @returns the recorded order lines
   */
  @Transactional()
  async createSubscriptionOrder({
    subscription,
    product,
    distribution,
    quantity,
  }: SubscriptionOrderInput): Promise<UserOrderEntity[]> {
    this.assertValidQuantity(product, quantity);
    if (product.catalogId !== subscription.catalogId || distribution.catalogId !== subscription.catalogId) {
      throw new OrderCreationError(
        `Le produit ${product.id} et la distribution ${distribution.id} doivent appartenir au catalogue de la souscription ${subscription.id}.`,
      );
    }
    const catalog = await product.catalog;
    await this.assertVendorEnabled(catalog);

    // serializes the stock computations of this product until the end of the transaction
    await this.productsRepo.findOne(product.id, { lock: { mode: 'pessimistic_write' } });
    const basket = await this.getOrCreateBasket(subscription.userId, distribution.multiDistribId);

    if (product.multiWeight) {
      const lineQuantities = getMultiWeightLineQuantities(quantity);
      await this.assertStockAvailable(catalog, product, distribution, lineQuantities.length);
      const orders: UserOrderEntity[] = [];
      for (const lineQuantity of lineQuantities) {
        orders.push(await this.saveOrder(subscription, product, distribution, basket, lineQuantity));
      }
      return orders;
    }

    const previousQuantity = await this.removePreviousOrders(subscription, product, distribution);
    const totalQuantity = quantity + previousQuantity;
    await this.assertStockAvailable(catalog, product, distribution, totalQuantity);
    return [await this.saveOrder(subscription, product, distribution, basket, totalQuantity)];
  }

  /**
   * Basket of the member for a multidistribution, created if needed with the next basket number.
   * An OPEN basket (shop basket being filled) is never used to record CSA orders.
   */
  @Transactional()
  async getOrCreateBasket(userId: number, multiDistribId: number): Promise<BasketEntity> {
    const existingBasket = await this.basketsRepo.findOne(
      { userId, multiDistribId, status: Not(BasketStatus.OPEN) },
      { lock: { mode: 'pessimistic_write' } },
    );
    if (existingBasket) return existingBasket;

    const { maxNum } = await this.basketsRepo
      .createQueryBuilder('basket')
      .select('MAX(basket.num)', 'maxNum')
      .where('basket.multiDistribId = :multiDistribId', { multiDistribId })
      .getRawOne<{ maxNum: number | null }>();
    return this.basketsRepo.save(
      this.basketsRepo.create({
        userId,
        multiDistribId,
        num: Math.max(maxNum ?? 0, 0) + 1,
        cdate: new Date(),
        status: BasketStatus.CONFIRMED,
        total: 0,
        data: '',
      }),
    );
  }

  private assertValidQuantity(product: ProductEntity, quantity: number): void {
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new OrderCreationError(`La quantité de ${product.name} doit être positive.`);
    }
    const mustBeInteger = !canHaveFloatQuantity(product) || (product.multiWeight && quantity > 1);
    if (mustBeInteger && !Number.isInteger(quantity)) {
      throw new OrderCreationError(`La quantité de ${product.name} doit être un nombre entier.`);
    }
  }

  private async assertVendorEnabled(catalog: CatalogEntity): Promise<void> {
    const vendor = await catalog.vendor;
    if (vendor.disabled !== null) {
      throw new OrderCreationError(`Le producteur ${vendor.name} est désactivé.`);
    }
  }

  private async assertStockAvailable(
    catalog: CatalogEntity,
    product: ProductEntity,
    distribution: DistributionEntity,
    stockUnits: number,
  ): Promise<void> {
    if (product.stock === null || !hasFlag(CatalogFlags.StockManagement, catalog.flags)) return;
    const availableStock = await this.productStockService.getAvailableStock(product, distribution);
    if (availableStock === null || stockUnits <= availableStock) return;
    throw new InsufficientStockError(product.name, stockUnits, availableStock);
  }

  /**
   * Deletes the previous orders of the member for this product at this distribution
   * @returns their total quantity
   */
  private async removePreviousOrders(
    subscription: CsaSubscriptionEntity,
    product: ProductEntity,
    distribution: DistributionEntity,
  ): Promise<number> {
    const previousOrders = await this.userOrdersRepo.find({
      where: { productId: product.id, userId: subscription.userId, distributionId: distribution.id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!previousOrders.length) return 0;
    await this.userOrdersRepo.delete(previousOrders.map((order) => order.id));
    return previousOrders.reduce((total, order) => total + order.quantity, 0);
  }

  private saveOrder(
    subscription: CsaSubscriptionEntity,
    product: ProductEntity,
    distribution: DistributionEntity,
    basket: BasketEntity,
    quantity: number,
  ): Promise<UserOrderEntity> {
    return this.userOrdersRepo.save(
      this.userOrdersRepo.create({
        quantity,
        productPrice: product.price,
        // fees on orders are disabled in camap-hx (Catalog.hasPercentageOnOrders always returns false)
        feesRate: 0,
        paid: false,
        date: new Date(),
        flags: 0,
        basketId: basket.id,
        distributionId: distribution.id,
        productId: product.id,
        userId: subscription.userId,
        userId2: null,
        subscriptionId: subscription.id,
      }),
    );
  }
}
