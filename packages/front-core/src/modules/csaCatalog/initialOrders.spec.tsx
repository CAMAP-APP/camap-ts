import { findInitialOrdersMinimumBreach } from './initialOrders';
import { RestDistributionState } from './interfaces';

describe('findInitialOrdersMinimumBreach', () => {
  const distribution = (id: number, total: number, state = RestDistributionState.Open) => ({ id, total, state });
  const find = (distributions: ReturnType<typeof distribution>[], minimum = 10) =>
    findInitialOrdersMinimumBreach(distributions, (d) => d.total, minimum);

  it('accepts anything without minimum per distribution', () => {
    expect(find([distribution(1, 0)], 0)).toBeNull();
  });

  it('accepts a first order reaching the minimum and no order at the next distributions', () => {
    expect(find([distribution(1, 10), distribution(2, 0), distribution(3, 0)])).toBeNull();
  });

  it('requires an order reaching the minimum at the first distribution', () => {
    const first = distribution(1, 0);
    expect(find([first, distribution(2, 15)])).toEqual({ distribution: first, isFirstDistribution: true });
    const tooLow = distribution(1, 5);
    expect(find([tooLow, distribution(2, 15)])).toEqual({ distribution: tooLow, isFirstDistribution: true });
  });

  it('ignores the absences to find the first distribution', () => {
    const second = distribution(2, 0);
    expect(find([distribution(1, 0, RestDistributionState.Absent), second])).toEqual({
      distribution: second,
      isFirstDistribution: true,
    });
    expect(find([distribution(1, 0, RestDistributionState.Absent), distribution(2, 12)])).toBeNull();
  });

  it('requires the minimum for every other order', () => {
    const tooLow = distribution(3, 4);
    expect(find([distribution(1, 10), distribution(2, 0), tooLow])).toEqual({
      distribution: tooLow,
      isFirstDistribution: false,
    });
  });
});
