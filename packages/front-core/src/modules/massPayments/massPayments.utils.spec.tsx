import { PaymentTypeId } from '@gql';
import {
  getAmountDue,
  isAmountValid,
  MassPaymentsSubscription,
  prefillAmounts,
  toFormValues,
  toPayments,
} from './massPayments.utils';

const subscription = (id: number, balance: number): MassPaymentsSubscription => ({
  subscriptionId: id,
  userId: id + 100,
  isSplit: false,
  balance,
  user: { firstName: 'Zoé', lastName: 'Zola' },
  user2: null,
  startDate: '2026-01-01',
  endDate: '2026-12-31',
});

describe('massPayments.utils', () => {
  it('getAmountDue is empty when nothing is due', () => {
    expect(getAmountDue(-12.5)).toBe(12.5);
    expect(getAmountDue(0)).toBe('');
    expect(getAmountDue(5)).toBe('');
  });

  it('prefillAmounts fills only the empty amounts', () => {
    const subscriptions = [subscription(1, -30), subscription(2, -20), subscription(3, 10)];
    const values = toFormValues(subscriptions, 'Paiement');
    values.rows[1].amount = 5;
    expect(prefillAmounts(values, subscriptions).rows.map(({ amount }) => amount)).toEqual([30, 5, '']);
  });

  it('prefillAmounts keeps apart the members who share a subscription', () => {
    const subscriptions = [subscription(1, -30), { ...subscription(1, -12), userId: 102, isSplit: true }];
    const { rows } = prefillAmounts(toFormValues(subscriptions, 'Paiement'), subscriptions);
    expect(rows.map(({ userId, amount }) => [userId, amount])).toEqual([[101, 30], [102, 12]]);
  });

  it('toPayments leaves out the empty and zero amounts, and keeps the refunds', () => {
    const values = toFormValues([1, 2, 3, 4].map((id) => subscription(id, 0)), ' Chèque ');
    values.rows[1].amount = 0;
    values.rows[2].amount = -4.2;
    values.rows[3].amount = 12;
    expect(toPayments(values)).toEqual([
      { subscriptionId: 3, userId: 103, type: PaymentTypeId.check, label: 'Chèque', amount: -4.2 },
      { subscriptionId: 4, userId: 104, type: PaymentTypeId.check, label: 'Chèque', amount: 12 },
    ]);
  });

  it.each([
    ['', true],
    [0, true],
    [19.99, true],
    [1.005, false],
    [-3.1, true],
    [Number.NaN, false],
  ] as [number | '', boolean][])('isAmountValid(%s) = %s', (amount, expected) => {
    expect(isAmountValid(amount)).toBe(expected);
  });
});
