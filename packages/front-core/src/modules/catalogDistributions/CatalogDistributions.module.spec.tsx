import { MockedProvider, MockedResponse } from '@apollo/client/testing';
import {
  CatalogDistributionLock,
  CatalogDistributionsDocument,
  CatalogDistributionsFragment,
  UpdateCatalogDistributionsDocument,
} from '@gql';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { GraphQLError } from 'graphql';
import React from 'react';
import CatalogDistributions from './CatalogDistributions.module';
import { applyInterval, applyPattern, CatalogDate, getChanges, groupByMonth, isChecked } from './catalogDistributions.utils';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string, options?: Record<string, unknown>) =>
    options ? `${key} ${Object.values(options).join(' ')}` : key;
  return { useCamapTranslation: () => ({ t }) };
});
jest.mock('react-i18next', () => {
  const t = (key: string) => key;
  return { useTranslation: () => ({ t }) };
});

const genDate = (id: number, day: string, values: Partial<CatalogDate> = {}): CatalogDate => ({
  __typename: 'CatalogDistribution',
  multiDistribId: id,
  distributionId: null,
  start: `${day}T17:30:00.000Z`,
  end: `${day}T18:30:00.000Z`,
  placeName: 'Salle',
  ordersCount: 0,
  lock: null,
  ...values,
});

// un jeudi par semaine
const DATES = ['2099-01-08', '2099-01-15', '2099-01-22', '2099-01-29', '2099-02-05'].map((day, index) =>
  genDate(index + 1, day),
);
const NOW = new Date('2098-12-01T00:00:00.000Z');

const CATALOG: CatalogDistributionsFragment = {
  __typename: 'CatalogDistributions',
  catalogId: 1,
  vendorName: 'Ferme',
  isClassic: false,
  hasCommittedDates: false,
  catalogMinOrdersTotal: 0,
  hasSubscriptions: false,
  alternatingSubscriptionsCount: 0,
  contact: null,
  distributions: DATES,
};

describe('catalogDistributions.utils', () => {
  const NONE = new Set<number>();
  const getCheckedIds = (dates: CatalogDate[], pattern: Parameters<typeof applyPattern>[2]) => {
    const toggled = applyPattern(dates, NONE, pattern, NOW);
    return dates.filter((date) => isChecked(date, toggled)).map(({ multiDistribId }) => multiDistribId);
  };

  it('applies the patterns', () => {
    expect(getCheckedIds(DATES, 'all')).toEqual([1, 2, 3, 4, 5]);
    expect(getCheckedIds(DATES, 'none')).toEqual([]);
  });

  it('checks a date every few weeks from the first one', () => {
    const getSeries = (dates: CatalogDate[], firstId: number, weeks: number, toggled: ReadonlySet<number> = NONE) => {
      const first = dates.find(({ multiDistribId }) => multiDistribId === firstId)!;
      const next = applyInterval(dates, toggled, first, weeks, NOW);
      return dates.filter((date) => isChecked(date, next)).map(({ multiDistribId }) => multiDistribId);
    };
    expect(getSeries(DATES, 1, 2)).toEqual([1, 3, 5]);
    expect(getSeries(DATES, 2, 2)).toEqual([2, 4]);
    expect(getSeries(DATES, 1, 3)).toEqual([1, 4]);
    expect(getSeries(DATES, 1, 4)).toEqual([1, 5]);
    // the previous selection is replaced, before the first date as well
    expect(getSeries(DATES, 3, 2, new Set([1, 2, 4]))).toEqual([3, 5]);
    // but not the past
    expect(getSeries([genDate(9, '2098-01-09', { distributionId: 7 }), ...DATES], 3, 2)).toEqual([9, 3, 5]);
    // a week without distribution does not shift the series
    expect(getSeries([DATES[0], DATES[1], DATES[3], DATES[4]], 1, 2)).toEqual([1, 5]);
    // moved to the Wednesday of the same week
    expect(getSeries([DATES[0], DATES[1], genDate(3, '2099-01-21')], 1, 2)).toEqual([1, 3]);
    // Tuesday and Thursday distributions: the same day is kept
    const twoDays = ['2099-01-06', '2099-01-08', '2099-01-13', '2099-01-15', '2099-01-20', '2099-01-22'].map(
      (day, index) => genDate(index + 1, day),
    );
    expect(getSeries(twoDays, 1, 2)).toEqual([1, 5]);
    expect(getSeries(twoDays, 2, 2)).toEqual([2, 6]);
  });

  it('leaves the past and the locked dates as they are', () => {
    const dates = [
      genDate(1, '2098-01-08'),
      genDate(2, '2099-01-08', { distributionId: 9, lock: CatalogDistributionLock.REFUND }),
      genDate(3, '2099-01-15'),
    ];
    expect(getCheckedIds(dates, 'all')).toEqual([2, 3]);
    expect(getCheckedIds(dates, 'none')).toEqual([2]);
  });

  it('ignores the change of a date locked meanwhile', () => {
    const dates = [genDate(1, '2099-01-08', { lock: CatalogDistributionLock.SUBSCRIPTIONS }), DATES[1]];
    const { added, removed } = getChanges(dates, new Set([1, 2]));
    expect(added.map(({ multiDistribId }) => multiDistribId)).toEqual([2]);
    expect(removed).toEqual([]);
  });

  it('groups the dates by month', () => {
    expect(groupByMonth(DATES).map(({ length }) => length)).toEqual([4, 1]);
  });
});

describe('CatalogDistributions', () => {
  afterEach(cleanup);

  const load = (catalog: Partial<CatalogDistributionsFragment> = {}): MockedResponse => ({
    request: { query: CatalogDistributionsDocument, variables: { catalogId: 1 } },
    result: { data: { catalogDistributions: { ...CATALOG, ...catalog } } },
  });
  const save = (added: number[], removed: number[], result: MockedResponse['result']): MockedResponse => ({
    request: {
      query: UpdateCatalogDistributionsDocument,
      variables: { catalogId: 1, addedMultiDistribIds: added, removedMultiDistribIds: removed },
    },
    result,
  });
  const show = async (...mocks: MockedResponse[]) => {
    const view = render(
      <MockedProvider mocks={mocks}>
        <CatalogDistributions catalogId={1} />
      </MockedProvider>,
    );
    await view.findByText('title');
    return view;
  };
  const getBoxes = (view: ReturnType<typeof render>) =>
    view.queryAllByRole('checkbox') as HTMLInputElement[];

  it('saves the changes once they are confirmed', async () => {
    const saved = [genDate(1, '2099-01-08'), { ...DATES[1], distributionId: 8 }];
    const before = [genDate(1, '2099-01-08', { distributionId: 7 }), DATES[1]];
    const view = await show(
      load({ distributions: before }),
      save([2], [1], { data: { updateCatalogDistributions: { ...CATALOG, distributions: saved } } }),
      load({ distributions: saved }),
    );
    expect(view.queryByRole('button', { name: 'save' })).toBeNull();
    getBoxes(view).forEach((box) => fireEvent.click(box));
    view.getByText('changes 1 1');
    fireEvent.click(view.getByRole('button', { name: 'save' }));
    view.getByText(/^confirmAdded 1 Ferme/);
    view.getByText(/^confirmRemoved 1 Ferme/);
    view.getByText('removalRule');
    expect(view.queryByText('amountsChange')).toBeNull();
    fireEvent.click(view.getByRole('button', { name: 'confirm' }));
    await view.findByText('saved');
    expect(getBoxes(view).map(({ checked }) => checked)).toEqual([false, true]);
    expect(view.queryByRole('button', { name: 'save' })).toBeNull();
  });

  it('saves nothing without confirmation', async () => {
    const view = await show(load());
    fireEvent.click(view.getByRole('button', { name: 'patterns.all' }));
    fireEvent.click(view.getByRole('button', { name: 'save' }));
    const [, dialogCancel] = view.getAllByRole('button', { name: 'cancel', hidden: true });
    fireEvent.click(dialogCancel);
    await waitFor(() => expect(view.queryByRole('dialog')).toBeNull());
    fireEvent.click(view.getByRole('button', { name: 'cancel' }));
    expect(getBoxes(view).some(({ checked }) => checked)).toBe(false);
  });

  it('applies the chosen interval', async () => {
    const view = await show(load());
    const getSelect = (name: string) => view.getByRole('combobox', { name }) as HTMLSelectElement;
    expect([getSelect('interval.weeksLabel').value, getSelect('interval.firstLabel').value]).toEqual(['2', '1']);
    expect(Array.from(getSelect('interval.weeksLabel').options, ({ value }) => value)).toEqual(['2', '3', '4', '5', '6']);
    fireEvent.change(getSelect('interval.weeksLabel'), { target: { value: '3' } });
    fireEvent.change(getSelect('interval.firstLabel'), { target: { value: '2' } });
    expect(getBoxes(view).some(({ checked }) => checked)).toBe(false);
    fireEvent.click(view.getByRole('button', { name: 'interval.apply' }));
    expect(getBoxes(view).map(({ checked }) => checked)).toEqual([false, true, false, false, true]);
  });

  it('shows the refusal and the new locks', async () => {
    const participation = genDate(1, '2099-01-08', { distributionId: 7 });
    const view = await show(
      load({ distributions: [participation] }),
      save([], [1], { errors: [new GraphQLError('catalogDistributionsLocked')] }),
      load({ distributions: [{ ...participation, ordersCount: 1, lock: CatalogDistributionLock.REFUND }] }),
    );
    fireEvent.click(getBoxes(view)[0]);
    fireEvent.click(view.getByRole('button', { name: 'save' }));
    fireEvent.click(view.getByRole('button', { name: 'confirm' }));
    await view.findByText('errors:catalogDistributionsLocked');
    await view.findByText('locks.REFUND');
    expect(getBoxes(view)[0].checked).toBe(true);
    expect(getBoxes(view)[0].disabled).toBe(true);
  });

  it('does not warn about the amounts when a date is added', async () => {
    const view = await show(load({ hasSubscriptions: true }));
    fireEvent.click(getBoxes(view)[0]);
    fireEvent.click(view.getByRole('button', { name: 'save' }));
    view.getByText('removalRule');
    expect(view.queryByText('amountsChange')).toBeNull();
  });

  it('warns that the orders are deleted and that the date cannot be added again', async () => {
    const view = await show(
      load({
        isClassic: true, hasCommittedDates: true,
        hasSubscriptions: true,
        distributions: [
          genDate(1, '2099-01-08', { distributionId: 7, ordersCount: 2 }),
          { ...DATES[1], lock: CatalogDistributionLock.SUBSCRIPTIONS },
        ],
      }),
    );
    expect(view.queryByRole('button', { name: 'patterns.all' })).toBeNull();
    expect(view.queryByRole('button', { name: 'interval.apply' })).toBeNull();
    fireEvent.click(view.getByRole('button', { name: 'patterns.none' }));
    fireEvent.click(view.getByRole('button', { name: 'save' }));
    view.getByText('ordersDeleted');
    view.getByText('removalFinal');
    view.getByText('amountsChange');
  });

  it('gives the reduced minimum of a variable contract, which allows new dates', async () => {
    const view = await show(
      load({
        catalogMinOrdersTotal: 90,
        hasSubscriptions: true,
        distributions: [
          genDate(1, '2099-01-08', { distributionId: 7 }),
          genDate(2, '2099-01-15', { distributionId: 8 }),
          genDate(3, '2099-01-22', { distributionId: 9 }),
          DATES[3],
        ],
      }),
    );
    expect(view.queryByText('additionLocked')).toBeNull();
    fireEvent.click(getBoxes(view)[0]);
    fireEvent.click(getBoxes(view)[3]);
    fireEvent.click(view.getByRole('button', { name: 'save' }));
    expect(view.getByText(/^minimumChange/).textContent).toMatch(/90.*60/);
    expect(view.queryByText('removalFinal')).toBeNull();
  });

  it('warns that a past date cannot be removed afterwards', async () => {
    const view = await show(load({ distributions: [genDate(1, '2020-01-09')] }));
    fireEvent.click(view.getByRole('button', { name: 'showPast 1' }));
    fireEvent.click(getBoxes(view)[0]);
    fireEvent.click(view.getByRole('button', { name: 'save' }));
    view.getByText('pastFinal');
  });

  it('removes the dates of alternating subscriptions from the last one only', async () => {
    const distributions = [
      genDate(1, '2099-01-08', { distributionId: 7 }),
      genDate(2, '2099-01-15', { distributionId: 8 }),
      genDate(3, '2099-01-22', { distributionId: 9 }),
    ];
    const view = await show(load({ isClassic: true, hasCommittedDates: true, hasSubscriptions: true, alternatingSubscriptionsCount: 2, distributions }));
    const getStates = () => getBoxes(view).map((box) => [(box as HTMLInputElement).checked, (box as HTMLInputElement).disabled]);
    view.getByText(/^turnsLocked/);
    expect(getStates()).toEqual([[true, true], [true, true], [true, false]]);
    fireEvent.click(getBoxes(view)[2]);
    fireEvent.click(getBoxes(view)[1]);
    expect(getStates()).toEqual([[true, false], [false, false], [false, false]]);
    // the last date is back: the previous one as well
    fireEvent.click(getBoxes(view)[2]);
    expect(getStates()).toEqual([[true, true], [true, true], [true, false]]);
    expect(view.queryByRole('button', { name: 'save' })).toBeNull();
  });

  it('explains why a classic contract with subscriptions is locked', async () => {
    const lock = CatalogDistributionLock.SUBSCRIPTIONS;
    const view = await show(
      load({
        isClassic: true, hasCommittedDates: true,
        hasSubscriptions: true,
        distributions: [
          genDate(1, '2020-01-09', { distributionId: 7, lock: CatalogDistributionLock.PAST, ordersCount: 1 }),
          { ...DATES[0], lock },
        ],
      }),
    );
    view.getByText('additionLocked');
    expect(view.queryByRole('button', { name: 'patterns.all' })).toBeNull();
    expect(getBoxes(view)).toHaveLength(1);
    fireEvent.click(view.getByRole('button', { name: 'showPast 1' }));
    expect(getBoxes(view)).toHaveLength(2);
    view.getByText('orders 1');
    fireEvent.click(view.getByRole('button', { name: /^actions/ }));
    expect(view.getByRole('menuitem', { name: 'seeOrders' }).getAttribute('href')).toBe('/contractAdmin/orders/1?d=7');
    expect(view.queryByRole('menuitem', { name: 'editOrderDates' })).toBeNull();
  });
});
