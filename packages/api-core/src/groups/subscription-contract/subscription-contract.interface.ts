import { PaymentTypeId } from '../../payments/interfaces';
import { CatalogType } from '../../vendors/catalog.interface';

/**
 * Data needed to render the printable contract of a CSA subscription.
 * Every date is already formatted (dd/MM/yyyy) so the renderer has no timezone logic.
 */
export interface SubscriptionContractData {
  subscriptionId: number;
  editionDate: string;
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
}

export interface ContractEngagement {
  startDate: string;
  endDate: string;
  distributionsNb: number;
  absencesNb: number;
  effectiveDistributionsNb: number;
  distribMinOrdersTotal: number | null;
  catalogMinOrdersTotal: number | null;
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
  payments: ContractPayment[];
  allowedPaymentTypes: PaymentTypeId[];
  checkOrder: string | null;
}

export interface ContractPayment {
  date: string;
  type: PaymentTypeId | null;
  amount: number;
}
