import { getPaymentsClosingLimit } from 'camap-common';

/**
 * Condition SQL : les comptes du catalogue (alias `catalog`) ne sont pas clos. Même règle que arePaymentsClosed() de camap-common
 * et PaymentService.updateUserBalance() de camap-hx. À utiliser avec getOpenAccountsParams().
 */
export const OPEN_ACCOUNTS =
  '(catalog.paymentsClosed = 0 OR (catalog.paymentsClosed IS NULL AND catalog.endDate >= :paymentsClosingLimit))';

export const getOpenAccountsParams = (now: Date): { paymentsClosingLimit: Date } => ({
  paymentsClosingLimit: getPaymentsClosingLimit(now),
});
