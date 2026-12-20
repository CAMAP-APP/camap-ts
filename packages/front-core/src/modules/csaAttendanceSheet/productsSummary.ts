import { formatNumber } from 'camap-common';
import { AttendanceTableData } from '../../components/attendanceSheet/attendanceSheet.interface';
import { ProductUnit } from '../../components/utils/Product/ProductUnit';

export interface ProductsSummaryOrder {
  quantity: number;
  productPrice: number;
  product: {
    id: number;
    name: string;
    qt: number;
    unitType: number;
    price: number;
    ref?: string | null;
    multiWeight: boolean;
  };
}

export interface ProductsSummaryLine {
  weightOrVolume: string;
  quantity: number;
  productName: string;
  ref: string;
  unitPrice: number;
  total: number;
}

export interface ProductsSummary {
  lines: ProductsSummaryLine[];
  total: number;
}

/** Libellé d'une unité, « pièce(s) » étant traduit par l'appelant */
export type FormatProductUnit = (unitType: number, plural: boolean) => string;

/**
 * Reproduit View.smartQt de camap-hx : quantité commandée × contenance.
 */
const formatWeightOrVolume = (
  quantity: number,
  product: ProductsSummaryOrder['product'],
  formatProductUnit: FormatProductUnit,
): string => {
  const productQt = product.qt || 1;
  if (product.unitType === ProductUnit.Piece && productQt === 1) {
    return formatNumber(quantity);
  }
  const weightOrVolume = quantity * productQt;
  return `${formatNumber(weightOrVolume)} ${formatProductUnit(
    product.unitType,
    weightOrVolume > 1,
  )}`;
};

const average = (values: number[]): number =>
  values.reduce((acc, value) => acc + value, 0) / values.length;

/**
 * Récapitulatif des commandes d'une distribution par produit,
 * mêmes règles que ReportService.getOrdersByProduct de camap-hx
 * (bon de commande) :
 * - regroupement par référence, nom et prix du produit ;
 * - prix unitaire = moyenne des prix au moment des commandes ;
 * - produit multi-poids : on compte les commandes au lieu de sommer les quantités.
 * Les commandes à quantité nulle sont ignorées.
 */
export const getProductsSummary = (
  orders: ProductsSummaryOrder[],
  formatProductUnit: FormatProductUnit,
): ProductsSummary => {
  const groups = new Map<string, ProductsSummaryOrder[]>();
  orders
    .filter((order) => order.quantity > 0)
    .forEach((order) => {
      const { product } = order;
      const key = JSON.stringify([product.ref ?? '', product.name, product.price]);
      groups.set(key, [...(groups.get(key) ?? []), order]);
    });

  const lines = Array.from(groups.values())
    .map((groupOrders): ProductsSummaryLine => {
      const product = groupOrders.reduce(
        (acc, order) => (order.product.id > acc.id ? order.product : acc),
        groupOrders[0].product,
      );
      const summedQuantity = groupOrders.reduce(
        (acc, order) => acc + order.quantity,
        0,
      );
      return {
        weightOrVolume: formatWeightOrVolume(
          summedQuantity,
          product,
          formatProductUnit,
        ),
        quantity: product.multiWeight ? groupOrders.length : summedQuantity,
        productName: `${product.name} ${formatNumber(
          product.qt,
        )} ${formatProductUnit(product.unitType, summedQuantity > 1)}`,
        ref: product.ref ?? '',
        unitPrice: average(groupOrders.map((order) => order.productPrice)),
        total: groupOrders.reduce(
          (acc, order) => acc + order.quantity * order.productPrice,
          0,
        ),
      };
    })
    .sort((a, b) => a.productName.localeCompare(b.productName));

  return {
    lines,
    total: lines.reduce((acc, line) => acc + line.total, 0),
  };
};

/**
 * Mise en forme du récapitulatif pour les exports CSV et Excel
 */
export const getProductsSummaryTableData = (
  summary: ProductsSummary,
  t: (key: string) => string,
): AttendanceTableData => ({
  head: [
    { value: t('productsSummary.weightOrVolume') },
    { value: t('productsSummary.quantity') },
    { value: t('productsSummary.product') },
    { value: t('productsSummary.ref') },
    { value: t('productsSummary.unitPrice') },
    { value: t('productsSummary.total') },
  ],
  body: [
    ...summary.lines.map((line) => [
      [
        { value: line.weightOrVolume },
        { value: line.quantity, type: 'number' as const },
        { value: line.productName },
        { value: line.ref },
        { value: line.unitPrice, type: 'currency' as const },
        { value: line.total, type: 'currency' as const },
      ],
    ]),
    [
      [
        { value: t('productsSummary.total') },
        { value: '' },
        { value: '' },
        { value: '' },
        { value: '' },
        { value: summary.total, type: 'currency' as const },
      ],
    ],
  ],
});
