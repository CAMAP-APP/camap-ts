/** Ancre de la boîte des absences, sur la page de détail d'un contrat */
export const ABSENCES_ANCHOR = 'absences';

/** La boîte n'existe qu'une fois le contrat chargé : le navigateur ne peut pas y aller de lui-même */
export const scrollToAbsences = (block: HTMLElement | null): void => {
  if (window.location.hash === `#${ABSENCES_ANCHOR}`) block?.scrollIntoView({ block: 'center' });
};
