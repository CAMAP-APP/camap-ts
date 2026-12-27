import { format } from 'date-fns';

/** Les dates en base sont à l'heure de Paris et lues telles quelles : pas de conversion de fuseau. */
export const toDay = (dbDate: Date): string => format(dbDate, 'yyyy-MM-dd');
