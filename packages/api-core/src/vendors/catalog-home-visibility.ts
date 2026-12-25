import { CatalogHiddenReason, CatalogHomeVisibility } from './types/catalog-home-visibility.type';

interface OrdersPeriod {
  orderStartDate: Date;
  orderEndDate: Date;
  /** Date de la distribution */
  date: Date | null;
}

interface CatalogVisibilityData {
  usersCanOrder: boolean;
  /** Contrat variable : visible seulement si les commandes d'une distribution sont ouvertes */
  hasVariableOrders: boolean;
  startDate: Date;
  endDate: Date;
  distributions: OrdersPeriod[];
}

const getOrdersHiddenReason = (
  { distributions, endDate }: CatalogVisibilityData,
  at: Date,
): { reason: CatalogHiddenReason; nextOrdersOpening: Date | null } | null => {
  if (distributions.some((d) => d.orderStartDate <= at && d.orderEndDate > at)) return null;

  const nextOpenings = distributions
    .map((d) => d.orderStartDate)
    .filter((orderStartDate) => orderStartDate > at && orderStartDate < endDate)
    .sort((a, b) => a.getTime() - b.getTime());
  if (nextOpenings.length > 0) {
    return { reason: CatalogHiddenReason.ORDERS_NOT_OPEN_YET, nextOrdersOpening: nextOpenings[0] };
  }

  const hasUpcomingDistribution = distributions.some((d) => d.date !== null && d.date > at);
  return {
    reason: hasUpcomingDistribution
      ? CatalogHiddenReason.ORDERS_CLOSED
      : CatalogHiddenReason.NO_UPCOMING_DISTRIBUTION,
    nextOrdersOpening: null,
  };
};

/**
 * Le catalogue est-il dans les commandes ouvertes de l'accueil, et sinon pourquoi ?
 * Mêmes règles que `Catalog.hasOpenOrders()` de camap-hx : les garder identiques.
 */
export const getCatalogHomeVisibility = (catalog: CatalogVisibilityData, now: Date): CatalogHomeVisibility => {
  const { usersCanOrder, hasVariableOrders, startDate, endDate } = catalog;
  const hiddenReasons: CatalogHiddenReason[] = [];
  let nextOrdersOpening: Date | null = null;

  if (!usersCanOrder) hiddenReasons.push(CatalogHiddenReason.ONLINE_ORDERS_DISABLED);

  if (now >= endDate) {
    hiddenReasons.push(CatalogHiddenReason.ENDED);
  } else {
    const isStarted = now > startDate;
    if (!isStarted) hiddenReasons.push(CatalogHiddenReason.NOT_STARTED);

    // pas encore commencé : les commandes seront-elles ouvertes le jour du début ?
    const ordersReason = hasVariableOrders ? getOrdersHiddenReason(catalog, isStarted ? now : startDate) : null;
    if (ordersReason) {
      hiddenReasons.push(ordersReason.reason);
      nextOrdersOpening = ordersReason.nextOrdersOpening;
    }
  }

  return { visible: hiddenReasons.length === 0, hiddenReasons, startDate, endDate, nextOrdersOpening };
};
