import { isFutureDay, joinHours, splitHours } from './catalogForm.utils';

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

  it('isFutureDay compares days, not times', () => {
    const now = new Date(2026, 0, 10, 8);
    expect(isFutureDay(new Date(2026, 0, 10, 23), now)).toBe(false);
    expect(isFutureDay(new Date(2026, 0, 11), now)).toBe(true);
    expect(isFutureDay(null, now)).toBe(false);
  });
});
