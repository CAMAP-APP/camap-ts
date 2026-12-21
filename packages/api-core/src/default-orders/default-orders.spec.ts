import {
  AppliedDefaultOrder,
  capQuantityToStock,
  computeOrderedTotal,
  getAdjustedOrders,
  getOrderedInactiveProducts,
  getLastHourRange,
  parseAbsentDistribIds,
  parseDefaultOrders,
  sumOrderedQuantitiesByProduct,
  toReproducedQuantity,
} from './default-orders';

const wallClock = (date: Date): string =>
  `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()} ${date.getHours()}:${date.getMinutes()}`;

describe('default orders helpers', () => {
  describe('getLastHourRange', () => {
    it('is the previous full hour in Paris time (winter, UTC+1)', () => {
      const { from, to } = getLastHourRange(new Date('2026-12-20T09:05:00Z'));
      expect(wallClock(from)).toBe('2026-12-20 9:0');
      expect(wallClock(to)).toBe('2026-12-20 10:0');
    });

    it('is the previous full hour in Paris time (summer, UTC+2)', () => {
      const { from, to } = getLastHourRange(new Date('2026-07-01T22:00:00Z'));
      expect(wallClock(from)).toBe('2026-7-1 23:0');
      expect(wallClock(to)).toBe('2026-7-2 0:0');
    });
  });

  describe('parseDefaultOrders', () => {
    it('is empty without default orders', () => {
      expect(parseDefaultOrders(null)).toEqual([]);
      expect(parseDefaultOrders('[]')).toEqual([]);
    });

    it('keeps the lines with a quantity > 0, without their other fields', () => {
      const raw = JSON.stringify([
        { productId: 1, quantity: 2, productPrice: 3.5 },
        { productId: 2, quantity: 0 },
        { productId: 3, quantity: 0.5 },
      ]);
      expect(parseDefaultOrders(raw)).toEqual([
        { productId: 1, quantity: 2 },
        { productId: 3, quantity: 0.5 },
      ]);
    });

    it('throws on an unexpected format', () => {
      expect(() => parseDefaultOrders('{"productId":1}')).toThrow();
      expect(() => parseDefaultOrders('[{"productId":"1","quantity":1}]')).toThrow();
      expect(() => parseDefaultOrders('not json')).toThrow();
    });
  });

  describe('sumOrderedQuantitiesByProduct', () => {
    it('is empty without orders', () => {
      expect(sumOrderedQuantitiesByProduct([])).toEqual([]);
    });

    it('sums the quantities of each product, in the order of their first order', () => {
      const orders = [
        { productId: 2, quantity: 1 },
        { productId: 1, quantity: 0.1 },
        { productId: 2, quantity: 1 },
        { productId: 1, quantity: 0.2 },
      ];
      expect(sumOrderedQuantitiesByProduct(orders)).toEqual([
        { productId: 2, quantity: 2 },
        { productId: 1, quantity: 0.3 },
      ]);
    });

    it('drops the products ordered with a quantity of 0', () => {
      expect(
        sumOrderedQuantitiesByProduct([
          { productId: 1, quantity: 0 },
          { productId: 2, quantity: 3 },
        ]),
      ).toEqual([{ productId: 2, quantity: 3 }]);
    });
  });

  describe('toReproducedQuantity', () => {
    const fixedPrice = { bulk: false, multiWeight: false, variablePrice: false };
    const variablePrice = { bulk: false, multiWeight: false, variablePrice: true };
    const multiWeight = { bulk: false, multiWeight: true, variablePrice: true };
    const bulk = { bulk: true, multiWeight: false, variablePrice: true };

    it('keeps the quantity of a fixed price product', () => {
      expect(toReproducedQuantity(3, fixedPrice)).toBe(3);
    });

    it('counts each line of a multiweight product as 1 unit, whatever its weight', () => {
      expect(toReproducedQuantity(1.04342857142857, multiWeight)).toBe(1);
      expect(toReproducedQuantity(0.962285714285714, multiWeight)).toBe(1);
      expect(toReproducedQuantity(1.6, multiWeight)).toBe(1);
      expect(toReproducedQuantity(0.4, multiWeight)).toBe(1);
    });

    it('rounds the weighed quantity of a variable price product, at least 1 unit', () => {
      expect(toReproducedQuantity(0.4, variablePrice)).toBe(1);
      expect(toReproducedQuantity(2.1, variablePrice)).toBe(2);
      expect(toReproducedQuantity(2.6, variablePrice)).toBe(3);
    });

    it('keeps the quantity of a bulk product', () => {
      expect(toReproducedQuantity(1.25, bulk)).toBe(1.25);
    });

    it('is 0 for a line without quantity', () => {
      expect(toReproducedQuantity(0, multiWeight)).toBe(0);
    });
  });

  describe('parseAbsentDistribIds', () => {
    it('parses the comma separated ids', () => {
      expect(parseAbsentDistribIds('12,13, 14', 5)).toEqual([12, 13, 14]);
    });

    it('is limited to the catalog maximum of absences', () => {
      expect(parseAbsentDistribIds('12,13,14', 2)).toEqual([12, 13]);
      expect(parseAbsentDistribIds('12,13,14', 0)).toEqual([]);
    });

    it('ignores empty or invalid values', () => {
      expect(parseAbsentDistribIds(null, 3)).toEqual([]);
      expect(parseAbsentDistribIds('', 3)).toEqual([]);
      expect(parseAbsentDistribIds('12,,abc', 3)).toEqual([12]);
    });
  });

  describe('capQuantityToStock', () => {
    it('keeps the quantity with an unlimited or sufficient stock', () => {
      expect(capQuantityToStock(3, null, true)).toBe(3);
      expect(capQuantityToStock(3, 3, true)).toBe(3);
    });

    it('orders the available stock when it is not sufficient', () => {
      expect(capQuantityToStock(12, 10, true)).toBe(10);
      expect(capQuantityToStock(2, 1.5, false)).toBe(1.5);
    });

    it('rounds down to whole units when required', () => {
      expect(capQuantityToStock(3, 1.5, true)).toBe(1);
    });

    it('orders nothing when the stock is sold out', () => {
      expect(capQuantityToStock(2, 0, true)).toBe(0);
      expect(capQuantityToStock(2, -1, false)).toBe(0);
    });
  });

  describe('totals and adjustments', () => {
    const appliedOrders: AppliedDefaultOrder[] = [
      { productId: 1, productName: 'Pain', productPrice: 3.4, productActive: true, requested: 2, ordered: 2 },
      { productId: 2, productName: 'Brioche', productPrice: 0.1, productActive: false, requested: 3, ordered: 1 },
      { productId: 3, productName: 'Bouquet', productPrice: 2, productActive: false, requested: 1, ordered: 0 },
    ];

    it('computes the ordered total, rounded to the cent', () => {
      expect(computeOrderedTotal(appliedOrders)).toBe(6.9);
    });

    it('lists the lines ordered below the requested quantity', () => {
      expect(getAdjustedOrders(appliedOrders).map((order) => order.productId)).toEqual([2, 3]);
    });

    it('lists the disabled products that were ordered', () => {
      expect(getOrderedInactiveProducts(appliedOrders).map((order) => order.productId)).toEqual([2]);
    });
  });
});
