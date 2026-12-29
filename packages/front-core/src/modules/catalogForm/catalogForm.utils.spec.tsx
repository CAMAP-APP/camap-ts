import { CatalogFormValues, getPaymentsClosing, isFutureDay, joinHours, splitHours, toCatalogInput } from './catalogForm.utils';

describe('catalogForm.utils', () => {
  it.each([
    [null, null, null],
    [0, 0, 0],
    [12, 0, 12],
    [48, 2, 0],
    [60, 2, 12],
  ])('%s hours = %s days and %s hours', (total, days, hours) => {
    expect(splitHours(total)).toEqual({ days, hours });
    expect(joinHours({ days, hours })).toBe(total);
  });

  it('accepts only one of the two fields, and more than 23 hours', () => {
    expect(joinHours({ days: 3, hours: null })).toBe(72);
    expect(joinHours({ days: null, hours: 36 })).toBe(36);
  });

  it('toCatalogInput formats the days, empties the numbers and leaves out the number of volunteers', () => {
    const values: CatalogFormValues = {
      name: 'Contrat',
      contactId: 2,
      startDate: new Date(2026, 0, 5, 14),
      endDate: new Date(2026, 11, 31),
      firstDistribId: null,
      description: '',
      usersCanOrder: true,
      stockManagement: false,
      displayPricesOnGroupPage: false,
      notifyVendorOnOrderEnd: false,
      notifyContactOnOrderEnd: false,
      contractPdfEnabled: true,
      orderStartDaysBeforeDistrib: '',
      orderEndHoursBeforeDistrib: 60,
      distribMinOrdersTotal: 0,
      catalogMinOrdersTotal: '',
      paymentsClosed: null,
      distributorNum: 3,
    };
    const input = toCatalogInput(values);
    expect(input).toMatchObject({
      startDate: '2026-01-05',
      endDate: '2026-12-31',
      orderStartDaysBeforeDistrib: null,
      orderEndHoursBeforeDistrib: 60,
      distribMinOrdersTotal: 0,
      catalogMinOrdersTotal: null,
    });
    expect(input).not.toHaveProperty('distributorNum');
    expect(toCatalogInput({ ...values, contactId: null })).toBeNull();
  });

  it('getPaymentsClosing follows the end date, unless the group made a choice', () => {
    const now = new Date(2026, 11, 27);
    const recent = new Date(2026, 11, 1);
    const old = new Date(2026, 0, 1);
    expect(getPaymentsClosing({ endDate: null, paymentsClosed: null }, now)).toBeNull();
    expect(getPaymentsClosing({ endDate: recent, paymentsClosed: null }, now)).toMatchObject({ isClosed: false });
    expect(getPaymentsClosing({ endDate: old, paymentsClosed: null }, now)).toMatchObject({ isClosed: true });
    expect(getPaymentsClosing({ endDate: old, paymentsClosed: false }, now)).toMatchObject({
      isClosed: false,
      isClosedByDefault: true,
    });
  });

  it('isFutureDay compares days, not times', () => {
    const now = new Date(2026, 0, 10, 8);
    expect(isFutureDay(new Date(2026, 0, 10, 23), now)).toBe(false);
    expect(isFutureDay(new Date(2026, 0, 11), now)).toBe(true);
    expect(isFutureDay(null, now)).toBe(false);
  });
});
