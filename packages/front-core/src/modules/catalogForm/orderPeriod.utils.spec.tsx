import { CatalogType } from '@gql';
import { getFirstOrderPeriod, OrderPeriodStatus } from './orderPeriod.utils';

const NOW = new Date(2026, 0, 1, 12);

const distrib = {
  id: 1,
  day: '2026-02-20',
  date: new Date(2026, 1, 20, 18),
  isParticipating: false,
  orderStartDate: new Date(2026, 0, 10),
  orderEndDate: new Date(2026, 1, 15),
  defaultOrderStartDate: new Date(2026, 0, 10),
  defaultOrderEndDate: new Date(2026, 1, 15),
};

const variable = {
  type: CatalogType.TYPE_VARORDER,
  multiDistribs: [distrib],
  orderStartDaysBeforeDistrib: null,
  orderEndHoursBeforeDistrib: null,
};

const values = {
  startDate: new Date(2026, 0, 5),
  firstDistribId: 1,
  orderStartDaysBeforeDistrib: '' as const,
  orderEndHoursBeforeDistrib: null,
};

describe('getFirstOrderPeriod', () => {
  it('uses the default dates of the distribution without delays', () => {
    expect(getFirstOrderPeriod({ catalog: variable, values, now: NOW })).toEqual({
      start: distrib.orderStartDate,
      end: distrib.orderEndDate,
      isDefaultEndDelay: false,
      status: OrderPeriodStatus.OK,
    });
  });

  it('uses the delays, but does not open before the start of the catalog', () => {
    const period = getFirstOrderPeriod({
      catalog: variable,
      values: { ...values, orderStartDaysBeforeDistrib: 300, orderEndHoursBeforeDistrib: 60 },
      now: NOW,
    });
    expect(period).toEqual({
      start: values.startDate,
      end: new Date(2026, 1, 18, 6),
      isDefaultEndDelay: false,
      status: OrderPeriodStatus.OK,
    });
  });

  it('opens a classic contract at its start and closes it 72 hours before by default', () => {
    const catalog = { ...variable, type: CatalogType.TYPE_CONSTORDERS };
    expect(getFirstOrderPeriod({ catalog, values, now: NOW })).toMatchObject({
      start: values.startDate,
      end: new Date(2026, 1, 17, 18),
      isDefaultEndDelay: true,
    });
  });

  it('does not mention the default delay of a classic contract when it is not applied', () => {
    const catalog = { ...variable, type: CatalogType.TYPE_CONSTORDERS };
    expect(
      getFirstOrderPeriod({ catalog, values: { ...values, orderEndHoursBeforeDistrib: 60 }, now: NOW }),
    ).toMatchObject({ end: new Date(2026, 1, 18, 6), isDefaultEndDelay: false });

    // the vendor already takes part with the same delay: the customised closing is kept
    const participating = {
      ...catalog,
      multiDistribs: [{ ...distrib, isParticipating: true }],
      orderEndHoursBeforeDistrib: 72,
    };
    expect(getFirstOrderPeriod({ catalog: participating, values, now: NOW })).toMatchObject({
      end: distrib.orderEndDate,
      isDefaultEndDelay: false,
    });
  });

  it('keeps the customised closing of an existing distribution while the delay is unchanged', () => {
    const catalog = {
      ...variable,
      multiDistribs: [{ ...distrib, isParticipating: true }],
      orderEndHoursBeforeDistrib: 24,
    };
    const getEnd = (orderEndHoursBeforeDistrib: number) =>
      getFirstOrderPeriod({ catalog, values: { ...values, orderEndHoursBeforeDistrib }, now: NOW })?.end;
    expect(getEnd(24)).toEqual(distrib.orderEndDate);
    expect(getEnd(48)).toEqual(new Date(2026, 1, 18, 18));
  });

  it('goes back to the default dates of the distribution when the delays are cleared', () => {
    const catalog = {
      ...variable,
      multiDistribs: [
        {
          ...distrib,
          isParticipating: true,
          orderStartDate: new Date(2026, 1, 19, 18),
          orderEndDate: new Date(2026, 1, 19, 18),
        },
      ],
      orderStartDaysBeforeDistrib: 1,
      orderEndHoursBeforeDistrib: 24,
    };
    expect(getFirstOrderPeriod({ catalog, values, now: NOW })).toEqual({
      start: distrib.defaultOrderStartDate,
      end: distrib.defaultOrderEndDate,
      isDefaultEndDelay: false,
      status: OrderPeriodStatus.OK,
    });
  });

  it('warns when the vendor only takes part in other distributions', () => {
    const other = { ...distrib, id: 2, day: '2026-02-27', date: new Date(2026, 1, 27, 18), isParticipating: true };
    const catalog = { ...variable, multiDistribs: [distrib, other] };
    const getStatus = (firstDistribId: number) =>
      getFirstOrderPeriod({ catalog, values: { ...values, firstDistribId }, now: NOW })?.status;
    expect(getStatus(1)).toBe(OrderPeriodStatus.NOT_PARTICIPATING);
    expect(getStatus(2)).toBe(OrderPeriodStatus.OK);
  });

  it.each([
    // the reported case: the catalog starts on the day of its first distribution
    [OrderPeriodStatus.CLOSED_BEFORE_START, { startDate: new Date(2026, 1, 20) }, NOW],
    [OrderPeriodStatus.ALREADY_CLOSED, {}, new Date(2026, 1, 16)],
    [OrderPeriodStatus.NEVER_OPEN, { orderStartDaysBeforeDistrib: 1 }, NOW],
    [OrderPeriodStatus.SHORT, { startDate: new Date(2026, 1, 10) }, NOW],
    [OrderPeriodStatus.SHORT, {}, new Date(2026, 1, 9)],
  ])('%s', (status, changes, now) => {
    expect(getFirstOrderPeriod({ catalog: variable, values: { ...values, ...changes }, now })?.status).toBe(status);
  });

  it('ignores a past or missing distribution', () => {
    expect(getFirstOrderPeriod({ catalog: variable, values, now: new Date(2026, 2, 1) })).toBeNull();
    expect(getFirstOrderPeriod({ catalog: variable, values: { ...values, firstDistribId: null }, now: NOW })).toBeNull();
  });
});
