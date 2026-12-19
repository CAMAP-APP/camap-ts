import { StockTracking, StockTrackingPerDistribution } from 'camap-common';
import {
  computeAvailableStock,
  computeDistribStock,
  DistribStockContext,
  hasStockTracking,
  StockTrackedProduct,
} from './product-stock';

const product = (props: Partial<StockTrackedProduct> = {}): StockTrackedProduct => ({
  stock: 10,
  stockTracking: StockTracking.Global,
  stockTrackingPerDistrib: null,
  multiWeight: false,
  ...props,
});

const noContext: DistribStockContext = { periods: [], distributionIdsFromFirstPeriodStart: [] };
const distribution = { id: 3, date: new Date('2026-12-10T18:00:00Z') };

describe('product stock', () => {
  describe('hasStockTracking', () => {
    it('is false when the stock tracking is disabled or not set', () => {
      expect(hasStockTracking(product({ stockTracking: StockTracking.Disabled }))).toBe(false);
      expect(hasStockTracking(product({ stockTracking: null }))).toBe(false);
    });

    it('is true for a global or per distribution stock', () => {
      expect(hasStockTracking(product({ stockTracking: StockTracking.Global }))).toBe(true);
      expect(hasStockTracking(product({ stockTracking: StockTracking.PerDistribution }))).toBe(true);
    });
  });

  describe('computeDistribStock', () => {
    it('is null without stock tracking', () => {
      expect(
        computeDistribStock(product({ stockTracking: StockTracking.Disabled }), distribution, noContext),
      ).toBeNull();
    });

    it('is the product stock for a global stock', () => {
      expect(computeDistribStock(product({ stock: 7 }), distribution, noContext)).toBe(7);
    });

    it('is the product stock when the stock is always the same at each distribution', () => {
      const alwaysTheSame = product({
        stock: 4,
        stockTracking: StockTracking.PerDistribution,
        stockTrackingPerDistrib: StockTrackingPerDistribution.AlwaysTheSame,
      });
      expect(computeDistribStock(alwaysTheSame, distribution, noContext)).toBe(4);
    });

    // found in production data: per distribution products saved without a stock mode
    it('is the product stock for a per distribution stock without mode', () => {
      const withoutMode = product({ stock: 4, stockTracking: StockTracking.PerDistribution, stockTrackingPerDistrib: null });
      expect(computeDistribStock(withoutMode, distribution, noContext)).toBe(4);
    });

    describe('at regular intervals', () => {
      const intervals = product({
        stockTracking: StockTracking.PerDistribution,
        stockTrackingPerDistrib: StockTrackingPerDistribution.Intervals,
      });
      const context: DistribStockContext = {
        periods: [
          { stockPerDistribution: 5, frequencyRatio: 3, startDistributionDate: null, endDistributionDate: null },
        ],
        distributionIdsFromFirstPeriodStart: [1, 2, 3, 4, 5, 6, 7],
      };

      it('has stock one distribution out of frequencyRatio, from the start distribution', () => {
        const stocks = [1, 2, 3, 4, 5, 6, 7].map((id) =>
          computeDistribStock(intervals, { id, date: distribution.date }, context),
        );
        expect(stocks).toEqual([5, 0, 0, 5, 0, 0, 5]);
      });

      it('has no stock for a distribution before the start distribution', () => {
        expect(computeDistribStock(intervals, { id: 99, date: distribution.date }, context)).toBe(0);
      });

      it('has no stock with a zero frequency ratio', () => {
        const zeroRatio: DistribStockContext = {
          ...context,
          periods: [{ ...context.periods[0], frequencyRatio: 0 }],
        };
        expect(computeDistribStock(intervals, { id: 1, date: distribution.date }, zeroRatio)).toBe(0);
      });

      it('has no stock when no interval is configured yet', () => {
        expect(computeDistribStock(intervals, distribution, noContext)).toBe(0);
      });
    });

    describe('per period', () => {
      const perPeriod = product({
        stockTracking: StockTracking.PerDistribution,
        stockTrackingPerDistrib: StockTrackingPerDistribution.PerPeriod,
      });
      const context: DistribStockContext = {
        periods: [
          {
            stockPerDistribution: 8,
            frequencyRatio: 1,
            startDistributionDate: new Date('2026-11-01T18:00:00Z'),
            endDistributionDate: new Date('2026-11-30T18:00:00Z'),
          },
          {
            stockPerDistribution: 12,
            frequencyRatio: 1,
            startDistributionDate: new Date('2026-12-01T18:00:00Z'),
            endDistributionDate: new Date('2026-12-10T18:00:00Z'),
          },
        ],
        distributionIdsFromFirstPeriodStart: [],
      };

      it('is the stock of the period containing the distribution date, bounds included', () => {
        expect(computeDistribStock(perPeriod, distribution, context)).toBe(12);
        expect(
          computeDistribStock(perPeriod, { id: 1, date: new Date('2026-11-01T18:00:00Z') }, context),
        ).toBe(8);
      });

      it('is 0 outside of any period', () => {
        expect(
          computeDistribStock(perPeriod, { id: 9, date: new Date('2027-01-05T18:00:00Z') }, context),
        ).toBe(0);
      });

      it('throws when a period has no dates', () => {
        const broken: DistribStockContext = {
          ...context,
          periods: [{ ...context.periods[0], endDistributionDate: null }],
        };
        expect(() => computeDistribStock(perPeriod, distribution, broken)).toThrow();
      });
    });
  });

  describe('computeAvailableStock', () => {
    it('is null without stock or stock tracking', () => {
      expect(computeAvailableStock(product({ stock: null }), 10, [])).toBeNull();
      expect(computeAvailableStock(product({ stockTracking: StockTracking.Disabled }), 10, [])).toBeNull();
      expect(computeAvailableStock(product(), null, [])).toBeNull();
    });

    it('deducts the ordered quantities from the distribution stock', () => {
      expect(computeAvailableStock(product(), 10, [2, 3.5])).toBe(4.5);
    });

    it('counts each multiweight line as 1', () => {
      expect(computeAvailableStock(product({ multiWeight: true }), 10, [1.2, 0.8, 1.1])).toBe(7);
    });

    it('is never negative, unless asked', () => {
      expect(computeAvailableStock(product(), 2, [3])).toBe(0);
      expect(computeAvailableStock(product(), 2, [3], true)).toBe(-1);
    });

    it('rounds float artifacts', () => {
      expect(computeAvailableStock(product(), 1, [0.1, 0.2])).toBe(0.7);
    });
  });
});
