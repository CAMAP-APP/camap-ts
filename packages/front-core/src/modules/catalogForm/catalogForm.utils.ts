import { CatalogFormFieldsFragment, UpdateCatalogInput } from '@gql';
import { format, isValid, parseISO, startOfDay } from 'date-fns';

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
}

export const toFormValues = (catalog: CatalogFormFieldsFragment): CatalogFormValues => ({
  name: catalog.name,
  contactId: catalog.contactId ?? null,
  startDate: parseISO(catalog.startDate),
  endDate: parseISO(catalog.endDate),
  firstDistribId: catalog.firstDistribId ?? null,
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
});

const emptyToNull = (value: number | ''): number | null => (value === '' ? null : value);

/** null tant que les champs obligatoires, contrôlés par le formulaire, manquent */
export const toUpdateInput = (values: CatalogFormValues): UpdateCatalogInput | null => {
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
