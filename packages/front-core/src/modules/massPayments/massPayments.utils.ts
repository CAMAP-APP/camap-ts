import { MassPaymentInput, MassPaymentsFormQuery, PaymentTypeId } from '@gql';

export type MassPaymentsSubscription = MassPaymentsFormQuery['massPaymentsForm']['subscriptions'][number];

export const LABEL_MAX_LENGTH = 128;

export interface PaymentRow {
  subscriptionId: number;
  type: PaymentTypeId;
  label: string;
  /** Vide s'il n'y a pas de paiement à enregistrer */
  amount: number | '';
}

export interface MassPaymentsValues {
  rows: PaymentRow[];
}

/** Somme restant à payer, vide si la souscription est soldée */
export const getAmountDue = (balance: number): number | '' => (balance < 0 ? -balance : '');

export const toFormValues = (subscriptions: MassPaymentsSubscription[], label: string): MassPaymentsValues => ({
  rows: subscriptions.map(({ id }) => ({ subscriptionId: id, type: PaymentTypeId.check, label, amount: '' })),
});

/** Remplit les montants encore vides avec la somme restant à payer */
export const prefillAmounts = (
  { rows }: MassPaymentsValues,
  subscriptions: MassPaymentsSubscription[],
): MassPaymentsValues => {
  const balances = new Map(subscriptions.map(({ id, balance }) => [id, balance]));
  return {
    rows: rows.map((row) =>
      row.amount === '' ? { ...row, amount: getAmountDue(balances.get(row.subscriptionId) ?? 0) } : row,
    ),
  };
};

/** Un montant à zéro équivaut à un montant vide */
export const isAmountValid = (amount: number | ''): boolean =>
  amount === '' || (Number.isFinite(amount) && Math.abs(Math.round(amount * 100) - amount * 100) < 1e-6);

export const toPayments = ({ rows }: MassPaymentsValues): MassPaymentInput[] =>
  rows.flatMap(({ subscriptionId, type, label, amount }) =>
    amount === '' || amount === 0 ? [] : [{ subscriptionId, type, label: label.trim(), amount }],
  );
