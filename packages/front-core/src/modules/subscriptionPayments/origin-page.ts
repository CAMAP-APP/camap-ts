/** Pages avec un lien vers les paiements, où le bouton « Retour » doit ramener */
const ORIGIN_PAGES = [
  /^\/member\/view\/\d+$/,
  /^\/contractAdmin\/unsettled$/,
  /^\/subscriptions\/contract\/\d+(\/\d+)?$/,
];

/** Saisie, modification, transfert ou suppression d'un paiement : elles reviennent à la page des paiements */
const PAYMENT_PAGES = /^\/(contractAdmin\/subscriptions\/(payments|insertPayment|balanceTransfer)|transaction)\//;

/** Page d'où vient l'utilisateur, retenue dans l'onglet pendant qu'il saisit des paiements. null si aucune n'est connue. */
export const getOriginPage = (subscriptionId: number): string | null => {
  const { origin } = window.location;
  const path = document.referrer.startsWith(`${origin}/`) ? new URL(document.referrer).pathname : '';
  const storageKey = `subscriptionPaymentsOrigin-${subscriptionId}`;
  if (PAYMENT_PAGES.test(path)) return sessionStorage.getItem(storageKey);

  if (ORIGIN_PAGES.some((page) => page.test(path))) {
    sessionStorage.setItem(storageKey, path);
    return path;
  }
  sessionStorage.removeItem(storageKey);
  return null;
};
