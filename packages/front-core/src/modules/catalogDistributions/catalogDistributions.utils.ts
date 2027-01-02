import { CatalogDistributionsFragment } from '@gql';
import { addWeeks, differenceInCalendarISOWeeks, isSameMonth } from 'date-fns';

export type CatalogDate = CatalogDistributionsFragment['distributions'][number];

export type Pattern = 'all' | 'none';

/** Dates dont la participation est modifiée, mais pas encore enregistrée */
export type ToggledIds = ReadonlySet<number>;

export const getStart = ({ start }: CatalogDate): Date => new Date(start);

export const isPast = (date: CatalogDate, now: Date): boolean => getStart(date) < now;

/** Une date verrouillée entre-temps garde son état enregistré. */
export const isChecked = ({ multiDistribId, distributionId, lock }: CatalogDate, toggled: ToggledIds): boolean =>
  (distributionId !== null) !== (!lock && toggled.has(multiDistribId));

export const toggle = ({ multiDistribId }: CatalogDate, toggled: ToggledIds): ToggledIds => {
  const next = new Set(toggled);
  if (!next.delete(multiDistribId)) next.add(multiDistribId);
  return next;
};

/** Les dates passées ou verrouillées ne changent pas. */
const select = (
  dates: CatalogDate[],
  toggled: ToggledIds,
  isWanted: (date: CatalogDate) => boolean,
  now: Date,
): ToggledIds =>
  dates.reduce<ToggledIds>((result, date) => {
    if (date.lock || isPast(date, now)) return result;
    return isChecked(date, result) === isWanted(date) ? result : toggle(date, result);
  }, toggled);

export const applyPattern = (dates: CatalogDate[], toggled: ToggledIds, pattern: Pattern, now: Date): ToggledIds =>
  select(dates, toggled, () => pattern === 'all', now);

/**
 * Coche une date toutes les `weeks` semaines à partir de `first`, et décoche toutes les autres.
 * Une semaine sans distribution ne décale pas la série. Dans une semaine qui en a plusieurs, la plus proche
 * du jour et de l'heure de `first` est retenue.
 */
export const applyInterval = (
  dates: CatalogDate[],
  toggled: ToggledIds,
  first: CatalogDate,
  weeks: number,
  now: Date,
): ToggledIds => {
  const firstStart = getStart(first);
  const wanted = new Map<number, CatalogDate>([[0, first]]);
  dates.forEach((date) => {
    const week = differenceInCalendarISOWeeks(getStart(date), firstStart);
    if (week <= 0 || week % weeks !== 0) return;
    const target = addWeeks(firstStart, week).getTime();
    const getGap = (candidate: CatalogDate) => Math.abs(getStart(candidate).getTime() - target);
    const closest = wanted.get(week);
    if (!closest || getGap(date) < getGap(closest)) wanted.set(week, date);
  });
  const wantedIds = new Set(Array.from(wanted.values(), ({ multiDistribId }) => multiDistribId));
  return select(dates, toggled, ({ multiDistribId }) => wantedIds.has(multiDistribId), now);
};

export const getChanges = (dates: CatalogDate[], toggled: ToggledIds) => {
  const changed = dates.filter(({ multiDistribId, lock }) => !lock && toggled.has(multiDistribId));
  return {
    added: changed.filter(({ distributionId }) => distributionId === null),
    removed: changed.filter(({ distributionId }) => distributionId !== null),
  };
};

/** Dernière date à laquelle le producteur participera : avec des souscriptions alternées, la seule à pouvoir être retirée */
export const getLastChecked = (dates: CatalogDate[], toggled: ToggledIds): CatalogDate | undefined =>
  dates.filter((date) => isChecked(date, toggled)).pop();

/** Avec des souscriptions alternées, une date suivie d'une autre ne peut pas être retirée : les tours s'inverseraient. */
export const keepTurns = (dates: CatalogDate[], toggled: ToggledIds): ToggledIds => {
  const last = getLastChecked(dates, toggled);
  if (!last) return toggled;
  const isFollowed = (date: CatalogDate) => getStart(date) <= getStart(last);
  return getChanges(dates, toggled).removed.filter(isFollowed).reduce((result, date) => toggle(date, result), toggled);
};

export const groupByMonth = (dates: CatalogDate[]): CatalogDate[][] =>
  dates.reduce<CatalogDate[][]>((months, date) => {
    const month = months[months.length - 1];
    if (month && isSameMonth(getStart(month[0]), getStart(date))) month.push(date);
    else months.push([date]);
    return months;
  }, []);
