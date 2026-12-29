/** Pages avec un lien vers les paiements, où le bouton « Retour » doit ramener */
const ORIGIN_PAGES = [
  /^\/history$/,
  /^\/member\/view\/\d+$/,
  /^\/contractAdmin\/unsettled$/,
  /^\/subscriptions\/contract\/\d+(\/\d+)?$/,
];

/** Saisie, modification, transfert ou suppression d'un paiement : elles reviennent à la page des paiements */
const PAYMENT_PAGES = /^\/(contractAdmin\/subscriptions\/(payments|insertPayment|balanceTransfer)|transaction)\//;

/** Page d'où vient l'utilisateur, retenue dans l'onglet pendant qu'il saisit des paiements. null si aucune n'est connue. */
export const getOriginPage = (subscriptionId: number): string | null => {
  const { origin } = window.location;
  const { pathname: path, search } = new URL(document.referrer.startsWith(`${origin}/`) ? document.referrer : origin);
  const storageKey = `subscriptionPaymentsOrigin-${subscriptionId}`;
  if (PAYMENT_PAGES.test(path)) return sessionStorage.getItem(storageKey);

  if (ORIGIN_PAGES.some((page) => page.test(path))) {
    // l'adresse garde ce qui était affiché, comme la page des contrats terminés
    const originPage = `${path}${search}`;
    sessionStorage.setItem(storageKey, originPage);
    return originPage;
  }
  sessionStorage.removeItem(storageKey);
  return null;
};
