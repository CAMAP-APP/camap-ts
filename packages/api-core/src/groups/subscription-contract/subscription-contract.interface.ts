import { PaymentTypeId } from '../../payments/interfaces';
import { CatalogType } from '../../vendors/catalog.interface';

/**
 * The 4 kinds of documents, depending on the catalog engagement:
 * - classic: contrat AMAP classique
 * - variableDistribution: contrat AMAP variable with a minimum per distribution
 * - variableCatalog: contrat AMAP variable with a minimum over the contract duration only
 * - orderForm: variable catalog without any engagement (0 € / 0 €), printed as a "bon de commande"
 */
export type ContractKind = 'classic' | 'variableDistribution' | 'variableCatalog' | 'orderForm';

/**
 * Data needed to render the printable contract of a CSA subscription.
 * Every date is already formatted (dd/MM/yyyy) so the renderer has no timezone logic.
 */
export interface SubscriptionContractData {
  subscriptionId: number;
  kind: ContractKind;
  editionDate: string;
  /** Paris time of the edition, "14h05" */
  editionTime: string;
  groupName: string;
  groupLogo: string | null;
  vendorLogo: string | null;
  catalog: ContractCatalog;
  members: ContractParty[];
  vendor: ContractVendor;
  coordinator: ContractParty | null;
  engagement: ContractEngagement;
  products: ContractProductLine[];
  totals: ContractTotals;
  distributions: ContractDistributions;
  settlement: ContractSettlement;
}

export interface ContractCatalog {
  name: string;
  type: CatalogType;
  description: string | null;
  /** first / last distribution of the subscription, long format ("mercredi 16 décembre 2026") */
  firstDistributionDate: string | null;
  lastDistributionDate: string | null;
}

export interface ContractParty {
  name: string;
  addressLines: string[];
  email: string | null;
  phone: string | null;
}

export interface ContractVendor extends ContractParty {
  companyName: string;
  companyNumber: string | null;
  city: string | null;
}

export interface ContractEngagement {
  /** absences are managed on this catalog (else no absence nor effective distributions rows) */
  hasAbsences: boolean;
  startDate: string;
  endDate: string;
  distributionsNb: number;
  absencesNb: number;
  effectiveDistributionsNb: number;
  distribMinOrdersTotal: number | null;
  catalogMinOrdersTotal: number | null;
  /** the catalog minimum was reduced because the subscription started after the first distribution */
  catalogMinOrdersTotalIsProrated: boolean;
}

export interface ContractProductLine {
  name: string;
  packaging: string;
  unitPrice: number;
  quantity: number;
  subTotal: number;
}

/**
 * Where the product lines come from:
 * - defaultOrder: quantities per distribution (classic contract, or variable contract default order)
 * - orders: variable contract without default order, quantities cumulated from the recorded orders
 */
export type ContractProductsSource = 'defaultOrder' | 'orders';

export interface ContractTotals {
  productsSource: ContractProductsSource;
  perDistribution: number;
  contractTotal: number;
  isEstimated: boolean;
}

export interface ContractDistributions {
  placeLabel: string | null;
  scheduleLabel: string | null;
  dates: ContractDistributionDate[];
}

export interface ContractDistributionDate {
  date: string;
  isAbsence: boolean;
}

export interface ContractSettlement {
  contractTotal: number;
  paidTotal: number;
  remaining: number;
  /** amount due by each member, when they share the payments of the subscription */
  shares: ContractShare[];
  payments: ContractPayment[];
  /** checks are made out to the vendor */
  checkOrder: string;
}

export interface ContractShare {
  name: string;
  total: number;
  remaining: number;
}

export interface ContractPayment {
  date: string;
  type: PaymentTypeId | null;
  amount: number;
}
