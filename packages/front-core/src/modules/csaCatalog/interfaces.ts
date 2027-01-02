import { isAfter, isBefore } from 'date-fns';
import { Catalog, CatalogType, Distribution, Product, User } from '../../gql';
import { StockTracking } from 'camap-common';

export const restCsaCatalogTypeToType = (type: 0 | 1): CatalogType => {
  return type === 0 ? CatalogType.TYPE_CONSTORDERS : CatalogType.TYPE_VARORDER;
};

interface RestCsaCatalogDocument {
  id: number;
  name: string;
  url: string;
}

type RestDistribution = Distribution & {
  distributionStartDate: string;
  orderEndDate: string;
  orderStartDate: string;
};

export type RestCsaCatalog = Pick<
  Catalog,
  'id' | 'name' | 'startDate' | 'endDate' | 'vendor'
> & {
  absences: string;
  documents: RestCsaCatalogDocument[];
  constraints?: string;
  description?: string;
  type: 0 | 1;
  distributions: RestDistribution[];
  contact?: User;
  absentDistribsMaxNb?: number;
  distribMinOrdersTotal: number;
  hasStockManagement: boolean;
  catalogMinOrdersTotal: number;
  /** catalog option "Activer la génération de contrat PDF" */
  contractPdfEnabled?: boolean;
  products: (Pick<Product,
    'id' |
    'ref' |
    'name' |
    'image' |
    'price' |
    'vat' |
    'desc' |
    'qt' |
    'unitType' |
    'organic' |
    'variablePrice' |
    'bulk' |
    'active' |
    'catalogId' |
    'vendorId' |
    'multiWeight'
  > & {
    vatValue: number | null,
    orderable: boolean,
    stockTracking: StockTracking
  })[]
};

export type RestStocksPerProductDistribution = { [productId: number]: { [distribId: number]: number } };

export type RestCsaCatalogAbsences = {
  startDate: string;
  endDate: string;
  absentDistribsMaxNb?: number;
  possibleAbsentDistribs: RestDistribution[];
};

export enum RestDistributionState {
  Open,
  NotYetOpen,
  Closed,
  Absent,
}

export type RestDistributionEnriched = Distribution & {
  state: RestDistributionState;
  distributionStartDate: Date;
};

export const getEnrichedDistribution = (
  restDistribution: RestDistribution,
  absentDistribIds?: number[],
): RestDistributionEnriched => {
  const orderStartDate = new Date(restDistribution.orderStartDate);
  const orderEndDate = new Date(restDistribution.orderEndDate);
  const now = new Date();
  let state = RestDistributionState.Open;
  const isAbsent = absentDistribIds?.includes(restDistribution.id);
  if (isAbsent) {
    state = RestDistributionState.Absent;
  } else if (isAfter(orderStartDate, now)) {
    state = RestDistributionState.NotYetOpen;
  } else if (isBefore(orderEndDate, now)) {
    state = RestDistributionState.Closed;
  }

  return {
    ...restDistribution,
    distributionStartDate: new Date(restDistribution.distributionStartDate),
    orderEndDate,
    orderStartDate,
    state,
  };
};

/**
 * Une date ne se choisit que pour une seule absence, sauf celles qui s'y trouvaient déjà
 * après le regroupement de deux distributions.
 */
export const canChooseAbsence = (
  distributionId: number,
  index: number,
  selectedIds: number[],
  savedIds: number[] = [],
): boolean => {
  const count = (ids: number[]) => ids.filter((id) => id === distributionId).length;
  return count(selectedIds.filter((_, i) => i !== index)) < Math.max(count(savedIds), 1);
};

export type RestCsaCatalogSubscriptionDistributionOrder = {
  id: number;
  productId: number;
  qty: number;
};

export type RestCsaCatalogSubscriptionDistribution = {
  id: number;
  orders: RestCsaCatalogSubscriptionDistributionOrder[];
};

export type RestCsaDefaultOrder = {
  productId: number;
  quantity: number;
};

export type RestCsaDefaultOrderWithPrice = RestCsaDefaultOrder & {
  productPrice: number;
};

interface RestCsaMember {
  firstName: string;
  lastName: string;
}

export type RestCsaSubscription = {
  catalogId: number;
  startDate: string;
  endDate: string;
  id: number;
  distributions: RestCsaCatalogSubscriptionDistribution[];
  /** Une date regroupée avec une autre peut y être deux fois : une absence par panier */
  absentDistribIds: number[];
  /** Dates regroupées où il reste un panier malgré une absence */
  partlyAbsentDistribIds?: number[];
  constraints: string;
  /** Part de `shareOwner` si les membres partagent les paiements, sinon toute la souscription */
  totalOrdered: number;
  balance: number;
  shareOwner?: RestCsaMember | null;
  user: RestCsaMember;
  /** Second membre d'une souscription alternée */
  user2: RestCsaMember | null;
  defaultOrder: RestCsaDefaultOrder[];
  minSubscriptionOrder: number;
  /** Faux pour le second membre d'une souscription alternée, qui ne peut que la consulter */
  canEdit: boolean;
  canMemberEditConstOrders: boolean;
};

export type RestCsaSubscriptionAbsences = RestCsaCatalogAbsences & {
  absentDistribIds: number[];
  partlyAbsentDistribIds?: number[];
};
