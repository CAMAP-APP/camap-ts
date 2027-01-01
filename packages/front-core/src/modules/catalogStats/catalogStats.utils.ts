import { CatalogStatsQuery } from '@gql';
import { CSV_DELIMITER, UTF8_BOM } from '@utils/csv';
import { formatDateFr, formatNumber, formatUnit } from '@utils/fomat';
import { roundPrice } from 'camap-common';
import { TFunction } from 'i18next';
import Papa from 'papaparse';

export type Stats = CatalogStatsQuery['catalogStats'];
export type StatsProduct = Stats['products'][number];
export type StatsDistribution = Stats['distributions'][number];

/** Part en pourcentage, 0 si le total est nul */
export const getPercent = (value: number, total: number): number => (total > 0 ? (value / total) * 100 : 0);

/** Montant moyen d'un panier, null sans panier */
export const getAverageOrder = (ordersTotal: number, ordersCount: number): number | null =>
  ordersCount > 0 ? roundPrice(ordersTotal / ordersCount) : null;

export const countOrders = (distributions: StatsDistribution[]): number =>
  distributions.reduce((sum, { ordersCount }) => sum + ordersCount, 0);

const isSingleItem = ({ qt, unitType }: StatsProduct): boolean => !unitType && (qt ?? 1) === 1;

/** Contenance des produits vendus à l'unité : « 6 pièces », « 500 g ». Vide pour les produits pesés ou sans contenance */
export const formatPackaging = (product: StatsProduct, tUnit: TFunction): string => {
  const { qt, unitType, isMeasured } = product;
  if (isMeasured || qt === null || isSingleItem(product)) return '';
  return `${formatNumber(qt)} ${formatUnit(unitType ?? undefined, qt, tUnit)}`;
};

const getProductUnit = (product: StatsProduct, quantity: number, tUnit: TFunction): string =>
  product.isMeasured && !isSingleItem(product) ? formatUnit(product.unitType ?? undefined, quantity, tUnit) : '';

/** Quantité avec l'unité des produits pesés */
export const formatQuantity = (product: StatsProduct, quantity: number, tUnit: TFunction): string =>
  `${formatNumber(quantity)} ${getProductUnit(product, quantity, tUnit)}`.trim();

const buildCsv = (fields: string[], data: string[][]): string =>
  UTF8_BOM +
  Papa.unparse({ fields, data }, { delimiter: CSV_DELIMITER, newline: '\r\n', quotes: true, escapeFormulae: true });

/** L'unité a sa colonne, pour que les quantités restent des nombres dans un tableur */
export const buildProductsStatsCsv = (
  { products, ordersTotal, subscriptionsCount }: Stats,
  t: TFunction,
  tUnit: TFunction,
): string =>
  buildCsv(
    [
      t('products.ref'),
      t('products.name'),
      t('products.packaging'),
      t('products.active'),
      t('products.quantity'),
      t('products.distributedQuantity'),
      t('products.unit'),
      t('products.amount'),
      t('products.amountShare'),
      t('products.subscriptions'),
      t('products.subscriptionsShare'),
      t('products.distributions'),
    ],
    products.map((product) => [
      product.ref ?? '',
      product.name,
      formatPackaging(product, tUnit),
      t(product.active ? 'products.yes' : 'products.no'),
      formatNumber(product.quantity),
      formatNumber(product.distributedQuantity),
      getProductUnit(product, product.quantity, tUnit),
      formatNumber(product.ordersTotal),
      formatNumber(getPercent(product.ordersTotal, ordersTotal)),
      String(product.subscriptionsCount),
      formatNumber(getPercent(product.subscriptionsCount, subscriptionsCount)),
      String(product.distributionsCount),
    ]),
  );

export const buildDistributionsStatsCsv = ({ distributions }: Stats, t: TFunction): string =>
  buildCsv(
    [
      t('distributions.date'),
      t('distributions.orders'),
      t('distributions.amount'),
      t('distributions.average'),
      t('distributions.absences'),
    ],
    distributions.map(({ start, ordersCount, ordersTotal, absencesCount }) => [
      formatDateFr(new Date(start)),
      String(ordersCount),
      formatNumber(ordersTotal),
      formatNumber(getAverageOrder(ordersTotal, ordersCount) ?? undefined),
      String(absencesCount),
    ]),
  );
