export enum PaymentTypeId {
  cash = 'cash',
  check = 'check',
  transfer = 'transfer',
  onthespot = 'onthespot',
  moneypot = 'moneypot',
  cardTerminal = 'card-terminal',
}

// payment types made "on the spot"
export const ON_THE_SPOT_PAYMENT_TYPES: PaymentTypeId[] = [
  PaymentTypeId.cash,
  PaymentTypeId.check,
  PaymentTypeId.cardTerminal,
];

// payment types that a coordinator can record by hand
export const MANUAL_PAYMENT_TYPES: PaymentTypeId[] = [
  PaymentTypeId.cash,
  PaymentTypeId.check,
  PaymentTypeId.transfer,
  PaymentTypeId.cardTerminal,
];
