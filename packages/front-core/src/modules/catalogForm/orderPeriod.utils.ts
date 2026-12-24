import { CatalogFormFieldsFragment, CatalogType } from '@gql';
import { max, startOfDay, subDays, subHours } from 'date-fns';
import { CatalogFormValues } from './catalogForm.utils';

/** Délai appliqué par l'API à un contrat classique quand il est vide ou nul */
export const DEFAULT_CLASSIC_ORDER_END_HOURS = 72;

const SHORT_PERIOD_DAYS = 7;

export enum OrderPeriodStatus {
  OK = 'OK',
  /** Fermeture avant la date de début du catalogue */
  CLOSED_BEFORE_START = 'CLOSED_BEFORE_START',
  ALREADY_CLOSED = 'ALREADY_CLOSED',
  /** Ouverture après la fermeture */
  NEVER_OPEN = 'NEVER_OPEN',
  SHORT = 'SHORT',
  /** Le producteur est inscrit à d'autres distributions, mais pas à celle-ci */
  NOT_PARTICIPATING = 'NOT_PARTICIPATING',
}

export interface OrderPeriod {
  start: Date;
  end: Date;
  /** La fermeture vient du délai par défaut des contrats classiques */
  isDefaultEndDelay: boolean;
  status: OrderPeriodStatus;
}

type Values = Pick<
  CatalogFormValues,
  'startDate' | 'firstDistribId' | 'orderStartDaysBeforeDistrib' | 'orderEndHoursBeforeDistrib'
>;

interface Params {
  catalog: Pick<
    CatalogFormFieldsFragment,
    'type' | 'multiDistribs' | 'orderStartDaysBeforeDistrib' | 'orderEndHoursBeforeDistrib'
  >;
  values: Values;
  now?: Date;
}

const getStatus = (catalogStart: Date, start: Date, end: Date, now: Date): OrderPeriodStatus => {
  if (end <= catalogStart) return OrderPeriodStatus.CLOSED_BEFORE_START;
  if (end <= now) return OrderPeriodStatus.ALREADY_CLOSED;
  if (end <= start) return OrderPeriodStatus.NEVER_OPEN;
  // seul le temps restant compte
  if (max([start, now]) > subDays(end, SHORT_PERIOD_DAYS)) return OrderPeriodStatus.SHORT;
  return OrderPeriodStatus.OK;
};

/**
 * Période pendant laquelle les membres pourront commander pour la première distribution.
 * null si elle est inconnue ou si la distribution est passée.
 */
export const getFirstOrderPeriod = ({ catalog, values, now = new Date() }: Params): OrderPeriod | null => {
  const distrib = catalog.multiDistribs.find(({ id }) => id === values.firstDistribId);
  if (!distrib || !values.startDate) return null;
  const distribDate = new Date(distrib.date);
  if (distribDate <= now) return null;

  const isVariable = catalog.type === CatalogType.TYPE_VARORDER;
  const startDays = values.orderStartDaysBeforeDistrib || null;
  const endHours = values.orderEndHoursBeforeDistrib || (isVariable ? null : DEFAULT_CLASSIC_ORDER_END_HOURS);

  // un délai inchangé ne modifie pas les dates d'une distribution où le producteur est déjà inscrit
  const keepsStart = distrib.isParticipating && startDays === (catalog.orderStartDaysBeforeDistrib || null);
  const keepsEnd = distrib.isParticipating && endHours === (catalog.orderEndHoursBeforeDistrib || null);

  const isDefaultEndDelay = !isVariable && !values.orderEndHoursBeforeDistrib && !keepsEnd;

  // un délai vidé redonne les dates par défaut de la distribution
  const endDate = keepsEnd ? distrib.orderEndDate : distrib.defaultOrderEndDate;
  const defaultEnd = endDate ? new Date(endDate) : null;
  const end = endHours === null || keepsEnd ? defaultEnd : subHours(distribDate, endHours);
  if (!end) return null;

  const catalogStart = startOfDay(values.startDate);
  const startDate = keepsStart ? distrib.orderStartDate : distrib.defaultOrderStartDate;
  const defaultStart = startDate ? new Date(startDate) : catalogStart;
  const opening = startDays === null || keepsStart ? defaultStart : subDays(distribDate, startDays);
  // un contrat classique est ouvert aux souscriptions dès le début du catalogue
  const start = isVariable ? max([catalogStart, opening]) : catalogStart;

  // sans aucune inscription, le producteur sera inscrit plus tard : la période reste utile
  const isMissing = !distrib.isParticipating && catalog.multiDistribs.some(({ isParticipating }) => isParticipating);
  const status = isMissing ? OrderPeriodStatus.NOT_PARTICIPATING : getStatus(catalogStart, start, end, now);
  return { start, end, isDefaultEndDelay, status };
};
