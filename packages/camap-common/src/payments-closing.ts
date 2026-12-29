import { subDays } from "date-fns";

/** Les comptes d'un catalogue sont clos ce nombre de jours après sa fin */
export const PAYMENTS_CLOSING_DAYS = 180;

/** Un catalogue terminé avant cette date est clos, sauf si l'AMAP a choisi de le garder ouvert */
export const getPaymentsClosingLimit = (now: Date): Date => subDays(now, PAYMENTS_CLOSING_DAYS);

export const isPaymentsClosedByDefault = (endDate: Date, now: Date): boolean =>
  endDate < getPaymentsClosingLimit(now);

/** `paymentsClosed` : choix de l'AMAP, null pour la clôture automatique */
export const arePaymentsClosed = (
  { paymentsClosed, endDate }: { paymentsClosed: boolean | null; endDate: Date },
  now: Date
): boolean => paymentsClosed ?? isPaymentsClosedByDefault(endDate, now);
