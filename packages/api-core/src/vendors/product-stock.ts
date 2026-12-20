import { StockTracking, StockTrackingPerDistribution } from 'camap-common';

/**
 * Stock rules of a product, ported from camap-hx (db.Product.getDistribStock / getAvailableStock).
 *
 * 4 cases are handled:
 * - global stock: `stock` is the stock for ALL the distributions, every order decrements it;
 * - per distribution, always the same: `stock` is the stock of EACH distribution,
 *   only the orders of the distribution decrement it;
 * - per distribution, at regular intervals: the stock of the first ProductDistributionStock
 *   is available 1 distribution out of `frequencyRatio`, counted from its start distribution;
 * - per distribution, per period: the stock of the ProductDistributionStock whose period
 *   contains the distribution date.
 */

export interface StockTrackedProduct {
  stock: number | null;
  stockTracking: StockTracking | null;
  stockTrackingPerDistrib: StockTrackingPerDistribution | null;
  multiWeight: boolean;
}

export interface StockPeriod {
  stockPerDistribution: number;
  frequencyRatio: number;
  startDistributionDate: Date | null;
  endDistributionDate: Date | null;
}

export interface DistribStockContext {
  /** ProductDistributionStock rows of the product, in database order */
  periods: StockPeriod[];
  /**
   * Ids of the catalog distributions ordered by date, starting with the start distribution
   * of the first period (only used by the "intervals" rule)
   */
  distributionIdsFromFirstPeriodStart: number[];
}

export const hasStockTracking = (product: StockTrackedProduct): boolean =>
  product.stockTracking !== null && product.stockTracking !== StockTracking.Disabled;

const roundQuantity = (value: number): number => Math.round(value * 100) / 100;

/**
 * Initial stock of the product for a distribution, before orders are deducted.
 * @returns null when the product has no stock tracking
 */
export const computeDistribStock = (
  product: StockTrackedProduct,
  distribution: { id: number; date: Date },
  context: DistribStockContext,
): number | null => {
  if (!hasStockTracking(product)) return null;
  if (product.stockTracking !== StockTracking.PerDistribution) return product.stock;

  if (product.stockTrackingPerDistrib === StockTrackingPerDistribution.Intervals) {
    const firstPeriod = context.periods[0];
    // the product might be in creation, with a stock tracking not configured yet
    if (!firstPeriod) return 0;
    // ie. the 7th distribution with a "1/3" ratio has index 6: 6 % 3 === 0, it has stock
    const index = context.distributionIdsFromFirstPeriodStart.indexOf(distribution.id);
    const hasStock = firstPeriod.frequencyRatio > 0 && index % firstPeriod.frequencyRatio === 0;
    return hasStock ? firstPeriod.stockPerDistribution : 0;
  }

  if (product.stockTrackingPerDistrib === StockTrackingPerDistribution.PerPeriod) {
    const time = distribution.date.getTime();
    const period = context.periods.find((p) => {
      if (!p.startDistributionDate || !p.endDistributionDate) {
        throw new Error('A stock period is missing its start or end distribution date');
      }
      return p.startDistributionDate.getTime() <= time && time <= p.endDistributionDate.getTime();
    });
    return period ? period.stockPerDistribution : 0;
  }

  return product.stock;
};

/**
 * Remaining stock: initial stock minus the ordered quantities.
 * A multiweight product line always counts as 1, whatever its weight.
 * @param orderedQuantities quantities (> 0) of the orders that decrement this stock
 * @param allowNegative by default the result is >= 0; otherwise it shows the missing stock
 * @returns null when the product has no stock tracking
 */
export const computeAvailableStock = (
  product: StockTrackedProduct,
  distribStock: number | null,
  orderedQuantities: number[],
  allowNegative = false,
): number | null => {
  if (product.stock === null || distribStock === null || !hasStockTracking(product)) return null;
  const orderedTotal = orderedQuantities.reduce(
    (total, quantity) => total + (product.multiWeight ? 1 : quantity),
    0,
  );
  const availableStock = roundQuantity(distribStock - orderedTotal);
  if (!allowNegative && availableStock < 0) return 0;
  return availableStock;
};
