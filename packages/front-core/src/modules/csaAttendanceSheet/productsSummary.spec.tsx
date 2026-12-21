import { ProductUnit } from '../../components/utils/Product/ProductUnit';
import {
  getProductsSummary,
  getProductsSummaryTableData,
  ProductsSummaryOrder,
} from './productsSummary';

const UNIT_LABELS: Record<number, string> = {
  [ProductUnit.Kilogram]: 'Kg.',
  [ProductUnit.Gram]: 'g.',
  [ProductUnit.Litre]: 'L.',
  [ProductUnit.Centilitre]: 'cl.',
  [ProductUnit.Millilitre]: 'ml.',
};
const formatProductUnit = (unitType: number, plural: boolean) =>
  UNIT_LABELS[unitType] ?? (plural ? 'pièces' : 'pièce');

type Product = ProductsSummaryOrder['product'];
const product = (overrides: Partial<Product> = {}): Product => ({
  id: 1,
  name: 'Panier',
  qt: 1,
  unitType: ProductUnit.Piece,
  price: 10,
  ref: 'PAN',
  multiWeight: false,
  ...overrides,
});
const order = (
  orderedProduct: Product,
  quantity: number,
  productPrice = orderedProduct.price,
): ProductsSummaryOrder => ({ quantity, productPrice, product: orderedProduct });

describe('getProductsSummary', () => {
  it('sums the orders of each product, sorted by name', () => {
    const cheese = product({ id: 2, name: 'Fromage', price: 16, ref: 'FRO' });
    const basket = product({ id: 1, name: 'Panier', price: 13.5 });
    const summary = getProductsSummary(
      [order(basket, 2), order(cheese, 5), order(basket, 1)],
      formatProductUnit,
    );

    expect(summary.lines).toEqual([
      {
        weightOrVolume: '5',
        quantity: 5,
        productName: 'Fromage 1 pièces',
        ref: 'FRO',
        unitPrice: 16,
        total: 80,
      },
      {
        weightOrVolume: '3',
        quantity: 3,
        productName: 'Panier 1 pièces',
        ref: 'PAN',
        unitPrice: 13.5,
        total: 40.5,
      },
    ]);
    expect(summary.total).toBe(120.5);
  });

  it('uses the singular for a single piece', () => {
    const summary = getProductsSummary(
      [order(product(), 1)],
      formatProductUnit,
    );
    expect(summary.lines[0].productName).toBe('Panier 1 pièce');
  });

  it('shows the weight or volume of products sold by unit of measure', () => {
    const chicken = product({ qt: 1.5, unitType: ProductUnit.Kilogram });
    const summary = getProductsSummary([order(chicken, 3)], formatProductUnit);
    expect(summary.lines[0].weightOrVolume).toBe('4,50 Kg.');
    expect(summary.lines[0].productName).toBe('Panier 1,50 Kg.');
  });

  it('ignores the orders with no quantity', () => {
    const summary = getProductsSummary(
      [order(product(), 0)],
      formatProductUnit,
    );
    expect(summary).toEqual({ lines: [], total: 0 });
  });

  it('averages the price when it changed between orders', () => {
    const basket = product({ price: 12 });
    const summary = getProductsSummary(
      [order(basket, 1, 10), order(basket, 1, 12)],
      formatProductUnit,
    );
    expect(summary.lines).toHaveLength(1);
    expect(summary.lines[0].unitPrice).toBe(11);
    expect(summary.lines[0].total).toBe(22);
  });

  it('counts the orders of a multiweight product', () => {
    const chicken = product({
      qt: 2,
      unitType: ProductUnit.Kilogram,
      multiWeight: true,
    });
    const summary = getProductsSummary(
      [order(chicken, 1.2), order(chicken, 0.9)],
      formatProductUnit,
    );
    expect(summary.lines[0].quantity).toBe(2);
    expect(summary.lines[0].weightOrVolume).toBe('4,20 Kg.');
  });

  it('keeps apart products with different references', () => {
    const summary = getProductsSummary(
      [
        order(product({ id: 1, ref: 'A' }), 1),
        order(product({ id: 2, ref: 'B' }), 1),
      ],
      formatProductUnit,
    );
    expect(summary.lines.map((line) => line.ref)).toEqual(['A', 'B']);
  });
});

describe('getProductsSummaryTableData', () => {
  it('ends with the total row', () => {
    const summary = getProductsSummary(
      [order(product(), 2)],
      formatProductUnit,
    );
    const tableData = getProductsSummaryTableData(summary, (key) => key);

    expect(tableData.head).toHaveLength(6);
    expect(tableData.body).toHaveLength(2);
    expect(tableData.body[1][0][0]).toEqual({ value: 'productsSummary.total' });
    expect(tableData.body[1][0][5]).toEqual({ value: 20, type: 'currency' });
  });
});
