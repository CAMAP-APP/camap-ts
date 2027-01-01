import { MockedProvider } from '@apollo/client/testing';
import { CatalogStatsDocument } from '@gql';
import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { saveAs } from 'file-saver';
import { GraphQLError } from 'graphql';
import { TFunction } from 'i18next';
import React from 'react';
import { ProductUnit } from '../../components/utils/Product/ProductUnit';
import CatalogStats from './CatalogStats.module';
import {
  buildDistributionsStatsCsv,
  buildProductsStatsCsv,
  formatPackaging,
  formatQuantity,
  Stats,
  StatsDistribution,
  StatsProduct,
} from './catalogStats.utils';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string, options?: Record<string, unknown>) =>
    options ? `${key} ${Object.values(options).join(' ')}` : key;
  return { useCamapTranslation: () => ({ t, tUnit: t }) };
});
jest.mock('react-i18next', () => {
  const t = (key: string) => key;
  return { useTranslation: () => ({ t }) };
});
jest.mock('file-saver', () => ({ saveAs: jest.fn() }));

const t = ((key: string) => key) as unknown as TFunction;

const PRODUCT: StatsProduct = {
  __typename: 'CatalogStatsProduct',
  productId: 1,
  name: 'Œufs',
  ref: 'OE6',
  qt: 6,
  unitType: ProductUnit.Piece,
  isMeasured: false,
  active: true,
  quantity: 30,
  distributedQuantity: 20,
  ordersTotal: 75,
  subscriptionsCount: 9,
  distributionsCount: 2,
};

const WEIGHED: StatsProduct = {
  ...PRODUCT,
  productId: 2,
  name: 'Carottes',
  ref: null,
  qt: 0.5,
  unitType: ProductUnit.Kilogram,
  isMeasured: true,
  active: false,
  quantity: 12.5,
  distributedQuantity: 0,
  ordersTotal: 25,
  subscriptionsCount: 1,
  distributionsCount: 1,
};

const DISTRIBUTION: StatsDistribution = {
  __typename: 'CatalogStatsDistribution',
  distributionId: 1,
  start: '2026-12-04T17:00:00.000Z',
  isPast: true,
  ordersCount: 8,
  ordersTotal: 60,
  absencesCount: 0,
};

const UPCOMING: StatsDistribution = {
  ...DISTRIBUTION,
  distributionId: 2,
  start: '2099-01-09T17:00:00.000Z',
  isPast: false,
  ordersCount: 2,
  ordersTotal: 40,
};

const STATS: Stats = {
  __typename: 'CatalogStats',
  catalogId: 1,
  catalogName: 'Légumes',
  isClassic: false,
  ordersTotal: 100,
  distributedTotal: 60,
  membersCount: 12,
  subscriptionsCount: 10,
  products: [PRODUCT, WEIGHED],
  distributions: [DISTRIBUTION, UPCOMING],
};

/** Les lignes d'un tableau, avec des espaces ordinaires */
const getRows = (table: HTMLElement): string[][] =>
  within(table)
    .getAllByRole('row')
    .map((row) => Array.from(row.children).map((cell) => (cell.textContent ?? '').replace(/[\u00a0\u202f]/g, ' ')));

describe('CatalogStats', () => {
  afterEach(() => {
    cleanup();
    jest.clearAllMocks();
  });

  const request = { query: CatalogStatsDocument, variables: { catalogId: 1 } };
  const show = async (stats: Partial<Stats> = {}) => {
    const view = render(
      <MockedProvider mocks={[{ request, result: { data: { catalogStats: { ...STATS, ...stats } } } }]}>
        <CatalogStats catalogId={1} />
      </MockedProvider>,
    );
    await view.findByText('title');
    return view;
  };
  const toggle = (view: ReturnType<typeof render>, name: string) => fireEvent.click(view.getByRole('button', { name }));
  /** « Par distribution » est replié à l'arrivée */
  const showDistributions = async (stats?: Partial<Stats>) => {
    const view = await show(stats);
    toggle(view, 'distributions.title');
    return view;
  };

  it('opens the products, and the distributions on demand', async () => {
    const view = await show();
    view.getByRole('table', { name: 'products.title' });
    expect(view.queryByRole('table', { name: 'distributions.title' })).toBeNull();

    toggle(view, 'distributions.title');
    view.getByRole('table', { name: 'distributions.title' });
    toggle(view, 'products.title');
    await waitFor(() => expect(view.queryByRole('table', { name: 'products.title' })).toBeNull());
    view.getByRole('table', { name: 'distributions.title' });
  });

  it('shows the key figures', async () => {
    const view = await show();
    view.getByText('figures.ordersToDate');
    view.getByText(/^100,00/);
    view.getByText(/^figures.distributed 60,00/);
    view.getByText('12');
    view.getByText('figures.subscriptions 10');
    view.getByText('figures.pastDistributions 1');
    view.getByText(/^10,00/);
    view.getByText('figures.ordersCount 10');
  });

  it('shows the products of a variable contract', async () => {
    const view = await show();
    expect(getRows(view.getByRole('table', { name: 'products.title' })).slice(1)).toEqual([
      ['Œufs6 item_plural', '30', '20', '75,00 €', '75 %', 'products.countAndPercent 9 90', '2 / 2'],
      ['Carottesproducts.inactive', '12,50 Kg', '0 Kg', '25,00 €', '25 %', 'products.countAndPercent 1 10', '1 / 2'],
    ]);
  });

  it('does not count the distributions of each product of a classic contract', async () => {
    const view = await show({ isClassic: true });
    view.getByText('figures.orders');
    expect(view.queryByText('products.distributions')).toBeNull();
    expect(getRows(view.getByRole('table', { name: 'products.title' }))[1]).toHaveLength(6);
  });

  it('shows the distributions, and the absences only when there are some', async () => {
    const view = await showDistributions();
    const getTable = ({ getByRole }: typeof view) => getRows(getByRole('table', { name: 'distributions.title' }));
    expect(getTable(view)).toEqual([
      ['distributions.date', 'distributions.orders', 'distributions.amount', 'distributions.average'],
      ['4 déc. 2026', '8', '60,00 €', '7,50 €'],
      ['distributions.upcoming 9 janv. 2099', '2', '40,00 €', '20,00 €'],
    ]);
    cleanup();

    const absent = await showDistributions({
      distributions: [DISTRIBUTION, { ...UPCOMING, ordersCount: 0, ordersTotal: 0, absencesCount: 3 }],
    });
    expect(getTable(absent)[2]).toEqual(['distributions.upcoming 9 janv. 2099', '0', '0,00 €', '–', '3']);
  });

  it('shows an empty catalog', async () => {
    const view = await showDistributions({
      ordersTotal: 0,
      distributedTotal: 0,
      membersCount: 0,
      subscriptionsCount: 0,
      products: [],
      distributions: [],
    });
    view.getByText('products.none');
    view.getByText('distributions.none');
    view.getByText('–');
    expect(view.queryByRole('table')).toBeNull();
    expect(view.queryByRole('button', { name: /export/ })).toBeNull();
  });

  it('shows products without any order nor subscription', async () => {
    const product = { ...PRODUCT, quantity: 0, distributedQuantity: 0, ordersTotal: 0, subscriptionsCount: 0, distributionsCount: 0 };
    const view = await show({ ordersTotal: 0, subscriptionsCount: 0, products: [product] });
    expect(getRows(view.getByRole('table', { name: 'products.title' }))[1]).toEqual(
      ['Œufs6 item_plural', '0', '0', '0,00 €', '0 %', 'products.countAndPercent 0 0', '0 / 2'],
    );
  });

  it('exports both tables', async () => {
    const view = await showDistributions();
    fireEvent.click(view.getByRole('button', { name: 'products.export' }));
    expect(saveAs).toHaveBeenLastCalledWith(expect.any(Blob), 'products.fileName-Légumes.csv');
    fireEvent.click(view.getByRole('button', { name: 'distributions.export' }));
    expect(saveAs).toHaveBeenLastCalledWith(expect.any(Blob), 'distributions.fileName-Légumes.csv');
  });

  it('shows an error', async () => {
    const view = render(
      <MockedProvider mocks={[{ request, result: { errors: [new GraphQLError('Refusé')] } }]}>
        <CatalogStats catalogId={1} />
      </MockedProvider>,
    );
    await view.findByRole('alert');
  });
});

describe('catalogStats.utils', () => {
  it.each<[string, Partial<StatsProduct>, string, string]>([
    ['box', {}, '6 item_plural', '30'],
    ['bag', { qt: 500, unitType: ProductUnit.Gram }, '500 g', '30'],
    ['single item', { qt: 1 }, '', '30'],
    ['product without packaging', { qt: null, unitType: null }, '', '30'],
    ['weighed product', { isMeasured: true, unitType: ProductUnit.Kilogram }, '', '30 Kg'],
    ['single item of variable price', { isMeasured: true, qt: 1 }, '', '30'],
  ])('formats the quantity of a %s', (_, product, packaging, quantity) => {
    expect(formatPackaging({ ...PRODUCT, ...product }, t)).toBe(packaging);
    expect(formatQuantity({ ...PRODUCT, ...product }, 30, t)).toBe(quantity);
  });

  it('exports the products with numbers a spreadsheet can read', () => {
    const lines = buildProductsStatsCsv(STATS, t, t).split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[0].startsWith('\ufeff"products.ref";"products.name";"products.packaging"')).toBe(true);
    expect(lines[1]).toBe('"OE6";"Œufs";"6 item_plural";"products.yes";"30";"20";"";"75";"75";"9";"90";"2"');
    expect(lines[2]).toBe('"";"Carottes";"";"products.no";"12,50";"0";"Kg";"25";"25";"1";"10";"1"');
  });

  it('does not export a formula', () => {
    expect(buildProductsStatsCsv({ ...STATS, products: [{ ...PRODUCT, name: '=1+1' }] }, t, t)).toContain(`"'=1+1"`);
  });

  it('exports the distributions', () => {
    const empty = { ...UPCOMING, ordersCount: 0, ordersTotal: 0, absencesCount: 3 };
    expect(buildDistributionsStatsCsv({ ...STATS, distributions: [DISTRIBUTION, empty] }, t).split('\r\n').slice(1)).toEqual([
      '"04/12/2026";"8";"60";"7,50";"0"',
      '"09/01/2099";"0";"0";"";"3"',
    ]);
  });
});
