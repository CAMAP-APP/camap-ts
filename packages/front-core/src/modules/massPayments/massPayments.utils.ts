import { MassPaymentInput, MassPaymentsFormQuery, PaymentTypeId } from '@gql';

export type MassPaymentsSubscription = MassPaymentsFormQuery['massPaymentsForm']['subscriptions'][number];

export const LABEL_MAX_LENGTH = 128;

export interface PaymentRow {
  subscriptionId: number;
  /** Membre qui paie */
  userId: number;
  type: PaymentTypeId;
  label: string;
  /** Vide s'il n'y a pas de paiement à enregistrer */
  amount: number | '';
}

export interface MassPaymentsValues {
  rows: PaymentRow[];
}

/** Une souscription partagée a une ligne par membre */
export const getRowKey = ({ subscriptionId, userId }: Pick<PaymentRow, 'subscriptionId' | 'userId'>): string =>
  `${subscriptionId}-${userId}`;

/** Somme restant à payer, vide si la souscription est soldée */
export const getAmountDue = (balance: number): number | '' => (balance < 0 ? -balance : '');

export const toFormValues = (subscriptions: MassPaymentsSubscription[], label: string): MassPaymentsValues => ({
  rows: subscriptions.map(({ subscriptionId, userId }) => ({
    subscriptionId,
    userId,
    type: PaymentTypeId.check,
    label,
    amount: '',
  })),
});

/** Remplit les montants encore vides avec la somme restant à payer */
export const prefillAmounts = (
  { rows }: MassPaymentsValues,
  subscriptions: MassPaymentsSubscription[],
): MassPaymentsValues => {
  const balances = new Map(subscriptions.map((subscription) => [getRowKey(subscription), subscription.balance]));
  return {
    rows: rows.map((row) =>
      row.amount === '' ? { ...row, amount: getAmountDue(balances.get(getRowKey(row)) ?? 0) } : row,
    ),
  };
};

/** Un montant à zéro équivaut à un montant vide */
export const isAmountValid = (amount: number | ''): boolean =>
  amount === '' || (Number.isFinite(amount) && Math.abs(Math.round(amount * 100) - amount * 100) < 1e-6);

export const toPayments = ({ rows }: MassPaymentsValues): MassPaymentInput[] =>
  rows.flatMap(({ subscriptionId, userId, type, label, amount }) =>
    amount === '' || amount === 0 ? [] : [{ subscriptionId, userId, type, label: label.trim(), amount }],
  );
