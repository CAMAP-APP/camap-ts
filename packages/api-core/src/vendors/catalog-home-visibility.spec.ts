import { getCatalogHomeVisibility } from './catalog-home-visibility';
import { CatalogHiddenReason } from './types/catalog-home-visibility.type';

const day = (n: number) => new Date(Date.UTC(2026, 0, n));
const NOW = day(10);

const distribution = (open: number, close: number) => ({
  orderStartDate: day(open),
  orderEndDate: day(close),
  date: day(close + 2),
});

const catalog = {
  usersCanOrder: true,
  hasVariableOrders: true,
  startDate: day(1),
  endDate: day(31),
  distributions: [distribution(5, 15)],
};

describe('getCatalogHomeVisibility', () => {
  const R = CatalogHiddenReason;

  it('is visible when the orders of a distribution are open', () => {
    expect(getCatalogHomeVisibility(catalog, NOW)).toMatchObject({ visible: true, hiddenReasons: [] });
  });

  it('does not need any distribution for a classic contract', () => {
    const classic = { ...catalog, hasVariableOrders: false, distributions: [] };
    expect(getCatalogHomeVisibility(classic, NOW).visible).toBe(true);
  });

  it.each([
    ['online orders disabled', { usersCanOrder: false }, [R.ONLINE_ORDERS_DISABLED], null],
    ['ended', { endDate: day(9) }, [R.ENDED], null],
    ['starts later, orders open on that day', { startDate: day(12) }, [R.NOT_STARTED], null],
    [
      'starts later, orders open even later',
      { startDate: day(12), distributions: [distribution(14, 16)] },
      [R.NOT_STARTED, R.ORDERS_NOT_OPEN_YET],
      day(14),
    ],
    [
      'nearest opening first',
      { distributions: [distribution(20, 22), distribution(12, 14)] },
      [R.ORDERS_NOT_OPEN_YET],
      day(12),
    ],
    ['orders closed, distribution to come', { distributions: [distribution(5, 9)] }, [R.ORDERS_CLOSED], null],
    // the opening time is included, the closing time is not
    ['closing right now', { distributions: [distribution(5, 10)] }, [R.ORDERS_CLOSED], null],
    ['past distributions', { distributions: [distribution(1, 3)] }, [R.NO_UPCOMING_DISTRIBUTION], null],
    ['no distribution', { distributions: [] }, [R.NO_UPCOMING_DISTRIBUTION], null],
    ['several reasons', { usersCanOrder: false, distributions: [] }, [R.ONLINE_ORDERS_DISABLED, R.NO_UPCOMING_DISTRIBUTION], null],
  ])('%s', (_, changes, hiddenReasons, nextOrdersOpening) => {
    expect(getCatalogHomeVisibility({ ...catalog, ...changes }, NOW)).toMatchObject({
      visible: false,
      hiddenReasons,
      nextOrdersOpening,
    });
  });
});
