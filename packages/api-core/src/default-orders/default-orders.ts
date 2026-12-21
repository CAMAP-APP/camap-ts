import { roundPrice } from 'camap-common';
import { startOfHour, subHours } from 'date-fns';
import { utcToZonedTime } from 'date-fns-tz';
import { TZ_PARIS } from '../common/constants';

/** One line of Subscription.defaultOrders (JSON written by camap-hx) */
export interface DefaultOrderLine {
  productId: number;
  quantity: number;
}

/**
 * Result of the default order of a product applied to a distribution:
 * `ordered` is lower than `requested` when the stock was not sufficient (0 when sold out).
 */
export interface AppliedDefaultOrder {
  productId: number;
  productName: string;
  productPrice: number;
  /** a disabled product is ordered anyway, and the coordinator is warned */
  productActive: boolean;
  requested: number;
  ordered: number;
}

export interface HourRange {
  /** included, Paris wall-clock time (as stored in the database) */
  from: Date;
  /** excluded, Paris wall-clock time (as stored in the database) */
  to: Date;
}

/**
 * The previous full hour, in Paris wall-clock time: at 10:05, from 09:00 to 10:00
 * (camap-hx DateTool.getLastHourRange)
 */
export const getLastHourRange = (now: Date): HourRange => {
  const to = startOfHour(utcToZonedTime(now, TZ_PARIS));
  return { from: subHours(to, 1), to };
};

const isDefaultOrderLine = (value: unknown): value is DefaultOrderLine => {
  if (typeof value !== 'object' || value === null) return false;
  const { productId, quantity } = value as Record<string, unknown>;
  return typeof productId === 'number' && typeof quantity === 'number';
};

/**
 * Lines of a default order with a quantity > 0
 * @throws when the JSON is not an array of { productId, quantity }
 */
export const parseDefaultOrders = (rawDefaultOrders: string | null): DefaultOrderLine[] => {
  if (!rawDefaultOrders) return [];
  const parsed: unknown = JSON.parse(rawDefaultOrders);
  if (!Array.isArray(parsed) || !parsed.every(isDefaultOrderLine)) {
    throw new Error('Invalid default orders');
  }
  return parsed
    .filter((line) => line.quantity > 0)
    .map(({ productId, quantity }) => ({ productId, quantity }));
};

/** Rounds the floating-point errors of summed quantities (eg. 0.1 + 0.2) */
const roundQuantity = (quantity: number): number => Math.round(quantity * 1000) / 1000;

/** Product characteristics telling how an ordered quantity can be reproduced */
export interface ReproducedProduct {
  bulk: boolean;
  multiWeight: boolean;
  variablePrice: boolean;
}

/**
 * Quantity of one order line to reproduce at another distribution.
 * The quantity of a weighed product is replaced by the weighed weight (eg. 1.0434 for one chicken):
 * - a multiweight product has one order line per unit, whatever its weight (camap-hx OrderService.editMultiWeight):
 *   each line is 1 unit;
 * - the units ordered of another variable price product are lost after weighing: the weighed quantity
 *   is rounded, at least 1 unit.
 * A bulk product keeps its quantity.
 */
export const toReproducedQuantity = (quantity: number, product: ReproducedProduct): number => {
  if (quantity <= 0) return 0;
  if (product.multiWeight) return 1;
  if (product.variablePrice && !product.bulk) return Math.max(Math.round(quantity), 1);
  return quantity;
};

/**
 * Orders of a distribution turned into order lines: one line per product, in the order of the first order
 * of each product, with the summed quantities (a multiweight product has one order per unit).
 * Lines with a total quantity <= 0 are dropped.
 */
export const sumOrderedQuantitiesByProduct = (
  orders: Pick<DefaultOrderLine, 'productId' | 'quantity'>[],
): DefaultOrderLine[] => {
  const quantities = new Map<number, number>();
  for (const { productId, quantity } of orders) {
    quantities.set(productId, roundQuantity((quantities.get(productId) ?? 0) + quantity));
  }
  return [...quantities.entries()]
    .filter(([, quantity]) => quantity > 0)
    .map(([productId, quantity]) => ({ productId, quantity }));
};

/**
 * Distributions declared as absences, limited to the catalog maximum like camap-hx
 * (Subscription.getAbsentDistribIds)
 */
export const parseAbsentDistribIds = (rawAbsentDistribIds: string | null, absentDistribsMaxNb: number): number[] => {
  if (!rawAbsentDistribIds) return [];
  return rawAbsentDistribIds
    .split(',')
    .map((id) => Number.parseInt(id, 10))
    .filter((id) => !Number.isNaN(id))
    .slice(0, Math.max(absentDistribsMaxNb, 0));
};

/**
 * Quantity that can be ordered given the available stock (null: unlimited).
 * Products ordered by whole units are rounded down.
 */
export const capQuantityToStock = (
  quantity: number,
  availableStock: number | null,
  wholeUnitsOnly: boolean,
): number => {
  if (availableStock === null || quantity <= availableStock) return quantity;
  const cappedQuantity = Math.max(availableStock, 0);
  return wholeUnitsOnly ? Math.floor(cappedQuantity) : cappedQuantity;
};

export const computeOrderedTotal = (appliedOrders: AppliedDefaultOrder[]): number =>
  appliedOrders.reduce((total, order) => roundPrice(total + roundPrice(order.ordered * order.productPrice)), 0);

export const getAdjustedOrders = (appliedOrders: AppliedDefaultOrder[]): AppliedDefaultOrder[] =>
  appliedOrders.filter((order) => order.ordered < order.requested);

/** Disabled products that were ordered */
export const getOrderedInactiveProducts = (appliedOrders: AppliedDefaultOrder[]): AppliedDefaultOrder[] =>
  appliedOrders.filter((order) => !order.productActive && order.ordered > 0);
