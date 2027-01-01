import { CatalogDistributionsFragment } from '@gql';
import { getISOWeek, isSameMonth } from 'date-fns';

export type CatalogDate = CatalogDistributionsFragment['distributions'][number];

export type Pattern = 'all' | 'none' | 'evenWeeks' | 'oddWeeks' | 'monthly';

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

const matchesPattern = (date: CatalogDate, previous: CatalogDate | undefined, pattern: Pattern): boolean => {
  switch (pattern) {
    case 'all':
      return true;
    case 'none':
      return false;
    case 'evenWeeks':
      return getISOWeek(getStart(date)) % 2 === 0;
    case 'oddWeeks':
      return getISOWeek(getStart(date)) % 2 === 1;
    case 'monthly':
      return !previous || !isSameMonth(getStart(previous), getStart(date));
  }
};

/** Les dates passées ou verrouillées ne changent pas. */
export const applyPattern = (
  dates: CatalogDate[],
  toggled: ToggledIds,
  pattern: Pattern,
  now: Date,
): ToggledIds =>
  dates.reduce<ToggledIds>((result, date, index) => {
    if (date.lock || isPast(date, now)) return result;
    const isWanted = matchesPattern(date, dates[index - 1], pattern);
    return isChecked(date, result) === isWanted ? result : toggle(date, result);
  }, toggled);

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
