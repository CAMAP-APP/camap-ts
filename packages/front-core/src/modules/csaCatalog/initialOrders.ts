import { RestDistributionState } from './interfaces';

export interface InitialOrdersMinimumBreach<D> {
  distribution: D;
  /** the first distribution of the subscription (not absent), whose order is mandatory */
  isFirstDistribution: boolean;
}

/**
 * Initial orders of a subscription to a contract with a minimum per distribution:
 * the order of the first distribution (not absent) is mandatory, since the default orders job
 * reproduces the previous order at each distribution without order;
 * the other distributions may be left without order, but an order must reach the minimum.
 * @param distributions the distributions of the subscription, sorted by date
 * @param getOrderTotal total of the order of a distribution
 * @returns the first distribution that does not meet the rule, or null
 */
export const findInitialOrdersMinimumBreach = <D extends { state: RestDistributionState }>(
  distributions: D[],
  getOrderTotal: (distribution: D) => number,
  distribMinOrdersTotal: number,
): InitialOrdersMinimumBreach<D> | null => {
  if (distribMinOrdersTotal <= 0) return null;
  const orderedDistributions = distributions.filter((d) => d.state !== RestDistributionState.Absent);
  for (const [index, distribution] of orderedDistributions.entries()) {
    const isFirstDistribution = index === 0;
    const total = getOrderTotal(distribution);
    if (total >= distribMinOrdersTotal) continue;
    if (isFirstDistribution || total > 0) return { distribution, isFirstDistribution };
  }
  return null;
};
