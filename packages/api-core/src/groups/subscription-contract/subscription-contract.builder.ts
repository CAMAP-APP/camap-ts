import { format } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { fr } from 'date-fns/locale';
import { formatNumber, formatUnit, Unit } from 'camap-common';
import { TZ_PARIS } from '../../common/constants';
import { PaymentTypeId } from '../../payments/interfaces';
import { CatalogType } from '../../vendors/catalog.interface';
import { CONTRACT_LABELS } from './subscription-contract.labels';
import {
  ContractDistributionDate,
  ContractDistributions,
  ContractEngagement,
  ContractKind,
  ContractParty,
  ContractPayment,
  ContractShare,
  ContractProductLine,
  ContractProductsSource,
  ContractTotals,
  ContractVendor,
  SubscriptionContractData,
} from './subscription-contract.interface';

/**
 * Raw dates handled here come from "raw" DATETIME columns: their local fields hold
 * the Paris wall-clock time (same convention as DistributionEntity.raw_date).
 */
export interface ContractUserInput {
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  address1: string | null;
  address2: string | null;
  zipCode: string | null;
  city: string | null;
}

export interface ContractVendorInput {
  name: string;
  peopleName: string | null;
  email: string | null;
  showEmail: boolean;
  phone: string | null;
  showPhone: boolean;
  address1: string | null;
  address2: string | null;
  zipCode: string | null;
  city: string | null;
  companyNumber: string | null;
}

export interface ContractPlaceInput {
  name: string;
  address1: string | null;
  address2: string | null;
  zipCode: string | null;
  city: string | null;
}

export interface ContractDistributionInput {
  id: number;
  start: Date;
  end: Date;
  place: ContractPlaceInput | null;
}

export interface ContractProductInput {
  id: number;
  name: string;
  price: number;
  qt: number | null;
  unitType: number | null;
}

export interface ContractOrderInput {
  productId: number;
  quantity: number;
  /** price at the time of the order */
  productPrice: number;
}

export interface ContractPaymentInput {
  date: Date;
  amount: number;
  type: PaymentTypeId | null;
}

export interface SubscriptionContractInput {
  editionDate: Date;
  subscription: {
    id: number;
    startDate: Date;
    endDate: Date;
    defaultOrders: string | null;
    absentDistribIds: string | null;
  };
  catalog: {
    name: string;
    type: CatalogType;
    description: string | null;
    distribMinOrdersTotal: number;
    catalogMinOrdersTotal: number;
    absentDistribsMaxNb: number;
    absencesStartDate: Date | null;
    absencesEndDate: Date | null;
    firstDistributionDate: Date | null;
    lastDistributionDate: Date | null;
    distributionsNb: number;
  };
  group: {
    name: string;
  };
  members: ContractUserInput[];
  vendor: ContractVendorInput;
  coordinator: ContractUserInput | null;
  subscriptionDistributions: ContractDistributionInput[];
  products: ContractProductInput[];
  /** UserOrders of the subscription (all distributions) */
  orders: ContractOrderInput[];
  realOrdersTotal: number;
  payments: ContractPaymentInput[];
  /** only for a subscription whose members share the payments */
  shares?: ContractShare[];
  groupLogo: string | null;
  vendorLogo: string | null;
}

interface DefaultOrder {
  productId: number;
  quantity: number;
}

const roundPrice = (value: number): number => Math.round(value * 100) / 100;

const formatShortDate = (date: Date): string => format(date, 'dd/MM/yyyy');

const formatLongDate = (date: Date): string => format(date, 'EEEE d MMMM yyyy', { locale: fr });

const formatHour = (date: Date): string => format(date, "H'h'mm");

const formatAddressLines = (address: {
  address1: string | null;
  address2: string | null;
  zipCode: string | null;
  city: string | null;
}): string[] => {
  const cityLine = [address.zipCode, address.city].filter((part) => !!part).join(' ');
  return [address.address1, address.address2, cityLine].filter((line): line is string => !!line);
};

const toParty = (user: ContractUserInput): ContractParty => ({
  name: `${user.firstName} ${user.lastName}`.trim(),
  addressLines: formatAddressLines(user),
  email: user.email || null,
  phone: user.phone || null,
});

const toVendor = (vendor: ContractVendorInput): ContractVendor => ({
  name: vendor.peopleName || vendor.name,
  companyName: vendor.name,
  companyNumber: vendor.companyNumber || null,
  addressLines: formatAddressLines(vendor),
  email: vendor.showEmail ? vendor.email || null : null,
  phone: vendor.showPhone ? vendor.phone || null : null,
  city: vendor.city || null,
});

/**
 * Same engagement rules as Catalog.hasConstraints() in camap-hx:
 * a variable catalog without any minimum is a simple order form.
 */
/**
 * Port of Catalog.hasAbsencesManagement() (camap-hx): absences only exist for classic contracts
 * and variable contracts with a minimum per distribution, when an absence period is configured.
 */
export const hasAbsencesManagement = (
  catalog: Pick<
    SubscriptionContractInput['catalog'],
    'type' | 'distribMinOrdersTotal' | 'absentDistribsMaxNb' | 'absencesStartDate' | 'absencesEndDate'
  >,
): boolean => {
  if (catalog.type !== CatalogType.TYPE_CONSTORDERS && !(catalog.distribMinOrdersTotal > 0)) return false;
  return catalog.absentDistribsMaxNb > 0 && !!catalog.absencesStartDate && !!catalog.absencesEndDate;
};

export const getContractKind = (catalog: {
  type: CatalogType;
  distribMinOrdersTotal: number;
  catalogMinOrdersTotal: number;
}): ContractKind => {
  if (catalog.type === CatalogType.TYPE_CONSTORDERS) return 'classic';
  if (catalog.distribMinOrdersTotal > 0) return 'variableDistribution';
  if (catalog.catalogMinOrdersTotal > 0) return 'variableCatalog';
  return 'orderForm';
};

/**
 * Parse Subscription.defaultOrders (JSON array of CSAOrder).
 * A malformed value is a data error: let it throw so the caller reports it.
 */
export const parseDefaultOrders = (defaultOrders: string | null): DefaultOrder[] => {
  if (!defaultOrders) return [];
  const parsed: unknown = JSON.parse(defaultOrders);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter(
      (order): order is DefaultOrder =>
        typeof order === 'object' &&
        order !== null &&
        typeof (order as DefaultOrder).productId === 'number' &&
        typeof (order as DefaultOrder).quantity === 'number',
    )
    .map((order) => ({ productId: order.productId, quantity: order.quantity }));
};

/**
 * Parse Subscription.absentDistribIds ("12,13,14"), truncated to the catalog maximum
 * like Subscription.getAbsentDistribIds() in camap-hx.
 */
export const parseAbsentDistribIds = (absentDistribIds: string | null, maxNb: number): number[] => {
  if (!absentDistribIds) return [];
  const ids = absentDistribIds
    .split(',')
    .map((id) => parseInt(id, 10))
    .filter((id) => !Number.isNaN(id));
  return ids.slice(0, Math.max(maxNb, 0));
};

export const formatPackaging = (qt: number | null, unitType: number | null): string => {
  if (qt === null || qt === undefined) return '';
  const unit = (unitType ?? Unit.Piece) as Unit;
  if (unit === Unit.Piece) {
    return `${formatNumber(qt)} ${qt > 1 ? CONTRACT_LABELS.pieces : CONTRACT_LABELS.piece}`;
  }
  return `${formatNumber(qt)} ${formatUnit(unit).replace(/\.$/, '')}`;
};

const buildProductLines = (
  defaultOrders: DefaultOrder[],
  products: ContractProductInput[],
): ContractProductLine[] => {
  const productsById = new Map(products.map((product) => [product.id, product]));
  return defaultOrders
    .filter((order) => order.quantity > 0 && productsById.has(order.productId))
    .map((order) => {
      const product = productsById.get(order.productId) as ContractProductInput;
      return {
        name: product.name,
        packaging: formatPackaging(product.qt, product.unitType),
        unitPrice: product.price,
        quantity: order.quantity,
        subTotal: roundPrice(order.quantity * product.price),
      };
    });
};

/**
 * Recorded orders cumulated per product and price (a price change during the season gives two lines).
 * Cancelled orders (quantity 0) are ignored.
 */
const buildOrderedProductLines = (
  orders: ContractOrderInput[],
  products: ContractProductInput[],
): ContractProductLine[] => {
  const productsById = new Map(products.map((product) => [product.id, product]));
  const lines = new Map<string, ContractProductLine>();
  orders
    .filter((order) => order.quantity > 0 && productsById.has(order.productId))
    .forEach((order) => {
      const key = `${order.productId}|${order.productPrice}`;
      const line = lines.get(key);
      if (line) {
        line.quantity += order.quantity;
        line.subTotal = roundPrice(line.quantity * line.unitPrice);
        return;
      }
      const product = productsById.get(order.productId) as ContractProductInput;
      lines.set(key, {
        name: product.name,
        packaging: formatPackaging(product.qt, product.unitType),
        unitPrice: order.productPrice,
        quantity: order.quantity,
        subTotal: roundPrice(order.quantity * order.productPrice),
      });
    });
  return [...lines.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr') || a.unitPrice - b.unitPrice);
};

const formatPlaceLabel =(place: ContractPlaceInput): string => {
  const address = formatAddressLines(place).join(', ');
  return address ? `${place.name}, ${address}` : place.name;
};

/** Common place / schedule of all distributions, or null when they differ */
const buildDistributions = (
  distributions: ContractDistributionInput[],
  absentIds: number[],
): ContractDistributions => {
  const dates: ContractDistributionDate[] = distributions.map((distribution) => ({
    date: formatShortDate(distribution.start),
    isAbsence: absentIds.includes(distribution.id),
  }));
  if (distributions.length === 0) return { placeLabel: null, scheduleLabel: null, dates };

  const placeLabels = new Set(
    distributions.map((distribution) => (distribution.place ? formatPlaceLabel(distribution.place) : '')),
  );
  const placeLabel = placeLabels.size === 1 ? [...placeLabels][0] || null : null;

  const schedules = new Set(
    distributions.map(
      (distribution) =>
        `${format(distribution.start, 'EEEE', { locale: fr })}|${formatHour(distribution.start)}|${formatHour(distribution.end)}`,
    ),
  );
  if (schedules.size !== 1) return { placeLabel, scheduleLabel: null, dates };
  const [dayName, startHour, endHour] = [...schedules][0].split('|');
  return { placeLabel, scheduleLabel: `Le ${dayName} de ${startHour} à ${endHour}`, dates };
};

/** Port of SubscriptionService.getSubscriptionConstraints() (camap-hx) */
const buildEngagement = (
  input: SubscriptionContractInput,
  distributionsNb: number,
  absencesNb: number,
  hasAbsences: boolean,
): ContractEngagement => {
  const { catalog, subscription } = input;
  const effectiveDistributionsNb = distributionsNb - absencesNb;
  const isVariable = catalog.type === CatalogType.TYPE_VARORDER;

  let catalogMinOrdersTotal: number | null = null;
  if (isVariable && catalog.catalogMinOrdersTotal > 0 && catalog.distributionsNb > 0) {
    // safer to do a "floor" than a "round" (same rule as camap-hx)
    catalogMinOrdersTotal = Math.floor(
      (effectiveDistributionsNb / catalog.distributionsNb) * catalog.catalogMinOrdersTotal,
    );
  }

  // the engagement starts at the first distribution of the subscription
  // (the next distribution when subscribing to a catalog which has already started)
  const distributions = input.subscriptionDistributions;
  const start = distributions.length > 0 ? distributions[0].start : subscription.startDate;
  const end = distributions.length > 0 ? distributions[distributions.length - 1].start : subscription.endDate;

  return {
    hasAbsences,
    startDate: formatShortDate(start),
    endDate: formatShortDate(end),
    distributionsNb,
    absencesNb,
    effectiveDistributionsNb,
    distribMinOrdersTotal: isVariable && catalog.distribMinOrdersTotal > 0 ? catalog.distribMinOrdersTotal : null,
    catalogMinOrdersTotal,
    catalogMinOrdersTotalIsProrated:
      catalogMinOrdersTotal !== null && effectiveDistributionsNb < catalog.distributionsNb,
  };
};

const buildTotals = (
  input: SubscriptionContractInput,
  productLines: ContractProductLine[],
  effectiveDistributionsNb: number,
  productsSource: ContractProductsSource,
): ContractTotals => {
  if (productsSource === 'orders') {
    return { productsSource, perDistribution: 0, contractTotal: roundPrice(input.realOrdersTotal), isEstimated: false };
  }
  const perDistribution = roundPrice(productLines.reduce((total, line) => total + line.subTotal, 0));
  if (input.catalog.type === CatalogType.TYPE_CONSTORDERS) {
    return { productsSource, perDistribution, contractTotal: roundPrice(input.realOrdersTotal), isEstimated: false };
  }
  return {
    productsSource,
    perDistribution,
    contractTotal: roundPrice(perDistribution * effectiveDistributionsNb),
    isEstimated: true,
  };
};

/** First / last distribution of the subscription (catalog ones as a fallback) */
const buildPeriod = (
  input: SubscriptionContractInput,
): { firstDistributionDate: string | null; lastDistributionDate: string | null } => {
  const distributions = input.subscriptionDistributions;
  const first = distributions.length > 0 ? distributions[0].start : input.catalog.firstDistributionDate;
  const last =
    distributions.length > 0 ? distributions[distributions.length - 1].start : input.catalog.lastDistributionDate;
  return {
    firstDistributionDate: first ? formatLongDate(first) : null,
    lastDistributionDate: last ? formatLongDate(last) : null,
  };
};

const buildPayments = (payments: ContractPaymentInput[]): ContractPayment[] =>
  [...payments]
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .map((payment) => ({
      date: formatShortDate(payment.date),
      type: payment.type,
      amount: roundPrice(payment.amount),
    }));

export const buildSubscriptionContractData = (input: SubscriptionContractInput): SubscriptionContractData => {
  const { catalog, subscription, group } = input;
  const kind = getContractKind(catalog);

  // absentDistribIds may remain from a former catalog setting: ignore them when absences are not managed
  const hasAbsences = hasAbsencesManagement(catalog);
  const absentIds = hasAbsences
    ? parseAbsentDistribIds(subscription.absentDistribIds, catalog.absentDistribsMaxNb)
    : [];
  const distributions = buildDistributions(input.subscriptionDistributions, absentIds);
  const absencesNb = distributions.dates.filter((date) => date.isAbsence).length;
  const engagement = buildEngagement(input, distributions.dates.length, absencesNb, hasAbsences);

  // a variable contract may have no default order (no minimum per distribution):
  // the recorded orders are then the only reflect of the subscription.
  // An order form always lists the recorded orders.
  const defaultOrderLines = buildProductLines(parseDefaultOrders(subscription.defaultOrders), input.products);
  const productsSource: ContractProductsSource =
    kind === 'orderForm' || (kind !== 'classic' && defaultOrderLines.length === 0) ? 'orders' : 'defaultOrder';
  const products =
    productsSource === 'orders' ? buildOrderedProductLines(input.orders, input.products) : defaultOrderLines;
  const totals = buildTotals(input, products, engagement.effectiveDistributionsNb, productsSource);

  const payments = buildPayments(input.payments);
  const paidTotal = roundPrice(payments.reduce((total, payment) => total + payment.amount, 0));

  return {
    subscriptionId: subscription.id,
    kind,
    editionDate: formatInTimeZone(input.editionDate, TZ_PARIS, 'dd/MM/yyyy'),
    editionTime: formatInTimeZone(input.editionDate, TZ_PARIS, "H'h'mm"),
    groupName: group.name,
    groupLogo: input.groupLogo,
    vendorLogo: input.vendorLogo,
    catalog: {
      name: catalog.name,
      type: catalog.type,
      description: catalog.description?.trim() || null,
      ...buildPeriod(input),
    },
    members: input.members.map(toParty),
    vendor: toVendor(input.vendor),
    coordinator: input.coordinator ? toParty(input.coordinator) : null,
    engagement,
    products,
    totals,
    distributions,
    settlement: {
      contractTotal: totals.contractTotal,
      paidTotal,
      remaining: roundPrice(Math.max(totals.contractTotal - paidTotal, 0)),
      shares: input.shares ?? [],
      payments,
      checkOrder: input.vendor.name,
    },
  };
};
