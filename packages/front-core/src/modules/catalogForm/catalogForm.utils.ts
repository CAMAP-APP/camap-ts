import { CatalogFormFieldsFragment, CatalogType, UpdateCatalogInput } from '@gql';
import { isPaymentsClosedByDefault, PAYMENTS_CLOSING_DAYS } from 'camap-common';
import { addDays, endOfDay, format, isValid, parseISO, startOfDay } from 'date-fns';

export const DOC_CLASSIC = 'https://wiki.amap44.org/fr/app/admin-contrat-classique';
export const DOC_VARIABLE = 'https://wiki.amap44.org/fr/app/admin-contrat-variable';

const HOURS_PER_DAY = 24;
const DAY_FORMAT = 'yyyy-MM-dd';

export interface DaysHours {
  days: number | null;
  hours: number | null;
}

/** 60 h → 2 jours et 12 heures. Sans délai, les deux champs sont vides. */
export const splitHours = (totalHours: number | null): DaysHours => {
  if (totalHours === null) return { days: null, hours: null };
  return { days: Math.floor(totalHours / HOURS_PER_DAY), hours: totalHours % HOURS_PER_DAY };
};

/** Un seul champ rempli suffit : l'autre vaut zéro. */
export const joinHours = ({ days, hours }: DaysHours): number | null => {
  if (days === null && hours === null) return null;
  return (days ?? 0) * HOURS_PER_DAY + (hours ?? 0);
};

export const formatDay = (date: Date): string => format(date, DAY_FORMAT);

/** Un catalogue qui commence après aujourd'hui n'est pas encore visible à l'accueil. */
export const isFutureDay = (date: Date | null, now = new Date()): date is Date =>
  date !== null && isValid(date) && startOfDay(date) > startOfDay(now);

export const getCatalogUrl = (catalogId: number): string => `/contractAdmin/view/${catalogId}`;

/** Type de contrat des URL de camap-hx */
export const parseCatalogType = (type: number): CatalogType =>
  type === 0 ? CatalogType.TYPE_CONSTORDERS : CatalogType.TYPE_VARORDER;

export interface CatalogFormValues {
  name: string;
  contactId: number | null;
  startDate: Date | null;
  endDate: Date | null;
  firstDistribId: number | null;
  description: string;
  usersCanOrder: boolean;
  stockManagement: boolean;
  displayPricesOnGroupPage: boolean;
  notifyVendorOnOrderEnd: boolean;
  notifyContactOnOrderEnd: boolean;
  contractPdfEnabled: boolean;
  /** Champs numériques : '' = vide */
  orderStartDaysBeforeDistrib: number | '';
  orderEndHoursBeforeDistrib: number | null;
  distribMinOrdersTotal: number | '';
  catalogMinOrdersTotal: number | '';
  /** null : clôture automatique après la fin du catalogue */
  paymentsClosed: boolean | null;
  /** À la création seulement */
  distributorNum: number | '';
}

export interface PaymentsClosing {
  isClosed: boolean;
  /** Sans choix de l'AMAP, à la date de fin saisie dans le formulaire */
  isClosedByDefault: boolean;
  /** Jour de la clôture automatique */
  day: Date;
}

/** null sans date de fin valide */
export const getPaymentsClosing = (
  { endDate, paymentsClosed }: Pick<CatalogFormValues, 'endDate' | 'paymentsClosed'>,
  now = new Date(),
): PaymentsClosing | null => {
  if (!endDate || !isValid(endDate)) return null;
  const isClosedByDefault = isPaymentsClosedByDefault(endOfDay(endDate), now);
  return {
    isClosed: paymentsClosed ?? isClosedByDefault,
    isClosedByDefault,
    day: addDays(endDate, PAYMENTS_CLOSING_DAYS),
  };
};

type MultiDistrib = CatalogFormFieldsFragment['multiDistribs'][number];

/** Distributions du groupe entre les dates du catalogue */
export const getSelectableDistribs = (
  multiDistribs: MultiDistrib[],
  startDate: Date | null,
  endDate: Date | null,
): MultiDistrib[] =>
  multiDistribs.filter(
    ({ day }) => (!startDate || day >= formatDay(startDate)) && (!endDate || day <= formatDay(endDate)),
  );

/** À défaut de choix enregistré, propose la première distribution où le producteur est inscrit. */
const getInitialFirstDistribId = ({ firstDistribId, multiDistribs }: CatalogFormFieldsFragment): number | null =>
  firstDistribId ?? multiDistribs.find(({ isParticipating }) => isParticipating)?.id ?? null;

export const toFormValues = (catalog: CatalogFormFieldsFragment): CatalogFormValues => ({
  name: catalog.name,
  contactId: catalog.contactId ?? null,
  startDate: parseISO(catalog.startDate),
  endDate: parseISO(catalog.endDate),
  firstDistribId: getInitialFirstDistribId(catalog),
  description: catalog.description ?? '',
  usersCanOrder: catalog.usersCanOrder,
  stockManagement: catalog.stockManagement,
  displayPricesOnGroupPage: catalog.displayPricesOnGroupPage,
  notifyVendorOnOrderEnd: catalog.notifyVendorOnOrderEnd,
  notifyContactOnOrderEnd: catalog.notifyContactOnOrderEnd,
  contractPdfEnabled: catalog.contractPdfEnabled,
  orderStartDaysBeforeDistrib: catalog.orderStartDaysBeforeDistrib ?? '',
  orderEndHoursBeforeDistrib: catalog.orderEndHoursBeforeDistrib ?? null,
  distribMinOrdersTotal: catalog.distribMinOrdersTotal,
  catalogMinOrdersTotal: catalog.catalogMinOrdersTotal,
  paymentsClosed: catalog.paymentsClosed ?? null,
  distributorNum: 0,
});

const emptyToNull = (value: number | ''): number | null => (value === '' ? null : value);

/** null tant que les champs obligatoires, contrôlés par le formulaire, manquent */
export const toCatalogInput = ({ distributorNum, ...values }: CatalogFormValues): UpdateCatalogInput | null => {
  const { contactId, startDate, endDate } = values;
  if (contactId === null || startDate === null || endDate === null) return null;
  return {
    ...values,
    contactId,
    startDate: formatDay(startDate),
    endDate: formatDay(endDate),
    orderStartDaysBeforeDistrib: emptyToNull(values.orderStartDaysBeforeDistrib),
    distribMinOrdersTotal: emptyToNull(values.distribMinOrdersTotal),
    catalogMinOrdersTotal: emptyToNull(values.catalogMinOrdersTotal),
  };
};
