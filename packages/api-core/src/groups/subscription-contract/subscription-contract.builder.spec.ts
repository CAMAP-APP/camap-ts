import { PaymentTypeId } from '../../payments/interfaces';
import { CatalogType } from '../../vendors/catalog.interface';
import {
  buildSubscriptionContractData,
  formatPackaging,
  getContractKind,
  parseAbsentDistribIds,
  parseDefaultOrders,
  SubscriptionContractInput,
} from './subscription-contract.builder';

const PLACE = {
  name: 'Salle des fêtes',
  address1: '1 place de la Mairie',
  address2: null,
  zipCode: '44000',
  city: 'Exempleville',
};

/** 4 thursday distributions, 18h30 - 19h30 */
const DISTRIBUTIONS = [
  { id: 11, start: new Date(2026, 8, 3, 18, 30), end: new Date(2026, 8, 3, 19, 30), place: PLACE },
  { id: 12, start: new Date(2026, 8, 17, 18, 30), end: new Date(2026, 8, 17, 19, 30), place: PLACE },
  { id: 13, start: new Date(2026, 9, 1, 18, 30), end: new Date(2026, 9, 1, 19, 30), place: PLACE },
  { id: 14, start: new Date(2026, 9, 15, 18, 30), end: new Date(2026, 9, 15, 19, 30), place: PLACE },
];

const buildInput = (overrides: Partial<SubscriptionContractInput> = {}): SubscriptionContractInput => ({
  editionDate: new Date(Date.UTC(2026, 11, 1, 10, 0)),
  subscription: {
    id: 4821,
    startDate: new Date(2026, 8, 3, 0, 0),
    endDate: new Date(2026, 9, 15, 23, 59, 59),
    defaultOrders: JSON.stringify([
      { productId: 1, productPrice: 2.2, quantity: 2 },
      { productId: 2, productPrice: 4.8, quantity: 1 },
      { productId: 3, productPrice: 3.5, quantity: 0 },
    ]),
    absentDistribIds: null,
  },
  catalog: {
    name: 'Fromages de chèvre',
    type: CatalogType.TYPE_VARORDER,
    description: '  Fromages fermiers  ',
    distribMinOrdersTotal: 10,
    catalogMinOrdersTotal: 100,
    absentDistribsMaxNb: 2,
    absencesStartDate: new Date(2026, 8, 1),
    absencesEndDate: new Date(2026, 9, 31),
    firstDistributionDate: new Date(2026, 8, 3, 18, 30),
    lastDistributionDate: new Date(2026, 9, 15, 18, 30),
    distributionsNb: 4,
  },
  group: {
    name: 'AMAP des Bords de Loire',
  },
  members: [
    {
      firstName: 'Marc',
      lastName: 'Lefebvre',
      email: 'marc@example.org',
      phone: '0600000002',
      address1: '3 rue des Lilas',
      address2: null,
      zipCode: '44000',
      city: 'Exempleville',
    },
  ],
  vendor: {
    name: 'GAEC de la Chèvrerie',
    peopleName: 'Claire et Paul Martin',
    email: 'gaec@example.org',
    showEmail: false,
    phone: '0600000003',
    showPhone: true,
    address1: '12 route des Prés',
    address2: null,
    zipCode: '44000',
    city: 'Exempleville',
    companyNumber: '12345678900012',
  },
  coordinator: null,
  subscriptionDistributions: DISTRIBUTIONS,
  products: [
    { id: 1, name: 'Crottin frais', price: 2.2, qt: 1, unitType: 0 },
    { id: 2, name: 'Bûche cendrée', price: 4.8, qt: 200, unitType: 2 },
    { id: 3, name: 'Faisselle', price: 3.5, qt: 500, unitType: 2 },
  ],
  orders: [],
  realOrdersTotal: 0,
  payments: [],
  groupLogo: null,
  vendorLogo: null,
  ...overrides,
});

describe('subscription contract builder', () => {
  describe('parseDefaultOrders', () => {
    it('returns an empty list when there is no default order', () => {
      expect(parseDefaultOrders(null)).toEqual([]);
      expect(parseDefaultOrders('')).toEqual([]);
    });

    it('ignores malformed entries', () => {
      expect(parseDefaultOrders('[{"productId":1,"quantity":2},{"productId":"x"},null]')).toEqual([
        { productId: 1, quantity: 2 },
      ]);
    });

    it('throws on invalid JSON so that the data error is reported', () => {
      expect(() => parseDefaultOrders('{not json')).toThrow();
    });
  });

  describe('parseAbsentDistribIds', () => {
    it('parses and truncates to the catalog maximum like camap-hx', () => {
      expect(parseAbsentDistribIds('12,13,14', 2)).toEqual([12, 13]);
      expect(parseAbsentDistribIds(null, 2)).toEqual([]);
      expect(parseAbsentDistribIds('12', 0)).toEqual([]);
    });
  });

  describe('formatPackaging', () => {
    it('formats pieces and weights', () => {
      expect(formatPackaging(1, 0)).toBe('1 pièce');
      expect(formatPackaging(12, 0)).toBe('12 pièces');
      expect(formatPackaging(200, 2)).toBe('200 g');
      expect(formatPackaging(1.5, 1)).toBe('1,50 Kg');
      expect(formatPackaging(null, 2)).toBe('');
    });
  });

  describe('getContractKind', () => {
    it.each([
      [CatalogType.TYPE_CONSTORDERS, 0, 0, 'classic'],
      [CatalogType.TYPE_VARORDER, 10, 0, 'variableDistribution'],
      [CatalogType.TYPE_VARORDER, 10, 100, 'variableDistribution'],
      [CatalogType.TYPE_VARORDER, 0, 100, 'variableCatalog'],
      [CatalogType.TYPE_VARORDER, 0, 0, 'orderForm'],
    ])('type %s, minimums %s / %s -> %s', (type, distribMinOrdersTotal, catalogMinOrdersTotal, kind) => {
      expect(getContractKind({ type, distribMinOrdersTotal, catalogMinOrdersTotal })).toBe(kind);
    });
  });

  describe('buildSubscriptionContractData', () => {
    it('lists the recorded orders of an order form, even with a default order', () => {
      const input = buildInput({ orders: [{ productId: 1, quantity: 3, productPrice: 2.2 }], realOrdersTotal: 6.6 });
      input.catalog.distribMinOrdersTotal = 0;
      input.catalog.catalogMinOrdersTotal = 0;

      const data = buildSubscriptionContractData(input);

      expect(data.kind).toBe('orderForm');
      expect(data.products).toEqual([
        { name: 'Crottin frais', packaging: '1 pièce', unitPrice: 2.2, quantity: 3, subTotal: 6.6 },
      ]);
      expect(data.totals).toMatchObject({ productsSource: 'orders', contractTotal: 6.6 });
    });

    it('gives the vendor city for the prefilled signature', () => {
      expect(buildSubscriptionContractData(buildInput()).vendor.city).toBe('Exempleville');
    });

    it('keeps only subscribed products and estimates the total of a variable contract', () => {
      const data = buildSubscriptionContractData(buildInput());

      expect(data.products.map((line) => line.name)).toEqual(['Crottin frais', 'Bûche cendrée']);
      expect(data.products[0]).toMatchObject({ quantity: 2, unitPrice: 2.2, subTotal: 4.4, packaging: '1 pièce' });
      expect(data.totals).toEqual({ productsSource: 'defaultOrder', perDistribution: 9.2, contractTotal: 36.8, isEstimated: true });
    });

    it('uses the real orders total for a classic contract', () => {
      const input = buildInput({ realOrdersTotal: 33.3 });
      input.catalog.type = CatalogType.TYPE_CONSTORDERS;

      const data = buildSubscriptionContractData(input);

      expect(data.totals).toEqual({ productsSource: 'defaultOrder', perDistribution: 9.2, contractTotal: 33.3, isEstimated: false });
      expect(data.engagement.distribMinOrdersTotal).toBeNull();
      expect(data.engagement.catalogMinOrdersTotal).toBeNull();
    });

    it('lists the recorded orders of a variable contract without default order', () => {
      const input = buildInput({
        orders: [
          { productId: 2, quantity: 1, productPrice: 4.8 },
          { productId: 1, quantity: 2, productPrice: 2.2 },
          { productId: 2, quantity: 1, productPrice: 4.8 },
          { productId: 2, quantity: 1, productPrice: 5 },
          { productId: 3, quantity: 0, productPrice: 3.5 },
        ],
        realOrdersTotal: 19,
      });
      input.subscription.defaultOrders = null;

      const data = buildSubscriptionContractData(input);

      expect(data.products).toEqual([
        { name: 'Bûche cendrée', packaging: '200 g', unitPrice: 4.8, quantity: 2, subTotal: 9.6 },
        { name: 'Bûche cendrée', packaging: '200 g', unitPrice: 5, quantity: 1, subTotal: 5 },
        { name: 'Crottin frais', packaging: '1 pièce', unitPrice: 2.2, quantity: 2, subTotal: 4.4 },
      ]);
      expect(data.totals).toEqual({ productsSource: 'orders', perDistribution: 0, contractTotal: 19, isEstimated: false });
      expect(data.settlement.contractTotal).toBe(19);
    });

    it('falls back on the orders when the default order only has zero quantities', () => {
      const input = buildInput({ orders: [] });
      input.subscription.defaultOrders = JSON.stringify([{ productId: 1, quantity: 0 }]);

      const data = buildSubscriptionContractData(input);

      expect(data.products).toEqual([]);
      expect(data.totals.productsSource).toBe('orders');
    });

    it('keeps the default order of a classic contract even without quantity', () => {
      const input = buildInput({ orders: [{ productId: 1, quantity: 1, productPrice: 2.2 }] });
      input.subscription.defaultOrders = null;
      input.catalog.type = CatalogType.TYPE_CONSTORDERS;

      expect(buildSubscriptionContractData(input).totals.productsSource).toBe('defaultOrder');
    });

    it('marks absences and computes the effective distributions and the prorated minimum', () => {
      const input = buildInput();
      input.subscription.absentDistribIds = '12,13,14';

      const data = buildSubscriptionContractData(input);

      expect(data.distributions.dates.map((date) => date.isAbsence)).toEqual([false, true, true, false]);
      expect(data.engagement).toMatchObject({
        distributionsNb: 4,
        absencesNb: 2,
        effectiveDistributionsNb: 2,
        distribMinOrdersTotal: 10,
        catalogMinOrdersTotal: 50,
      });
      expect(data.totals.contractTotal).toBe(18.4);
    });

    it('ignores absences on a variable contract without minimum per distribution', () => {
      const input = buildInput();
      input.catalog.distribMinOrdersTotal = 0;
      input.subscription.absentDistribIds = '12,13';

      const data = buildSubscriptionContractData(input);

      expect(data.engagement).toMatchObject({ hasAbsences: false, absencesNb: 0, effectiveDistributionsNb: 4 });
      expect(data.distributions.dates.some((date) => date.isAbsence)).toBe(false);
    });

    it('ignores absences when no absence period is configured, like camap-hx', () => {
      const input = buildInput();
      input.catalog.absencesStartDate = null;
      input.subscription.absentDistribIds = '12';

      expect(buildSubscriptionContractData(input).engagement).toMatchObject({ hasAbsences: false, absencesNb: 0 });
    });

    it('floors the prorated catalog minimum like camap-hx', () => {
      const input = buildInput({ subscriptionDistributions: DISTRIBUTIONS.slice(0, 3) });

      const { engagement } = buildSubscriptionContractData(input);

      expect(engagement.catalogMinOrdersTotal).toBe(75);
      expect(engagement.catalogMinOrdersTotalIsProrated).toBe(true);
    });

    it('does not flag the catalog minimum as prorated for a full season', () => {
      expect(buildSubscriptionContractData(buildInput()).engagement.catalogMinOrdersTotalIsProrated).toBe(false);
    });

    it('starts the engagement at the first distribution of the subscription', () => {
      const input = buildInput({ subscriptionDistributions: DISTRIBUTIONS.slice(1) });
      input.subscription.startDate = new Date(2026, 8, 5);

      const data = buildSubscriptionContractData(input);

      expect(data.engagement.startDate).toBe('17/09/2026');
      expect(data.engagement.endDate).toBe('15/10/2026');
      expect(data.catalog.firstDistributionDate).toBe('jeudi 17 septembre 2026');
      expect(data.catalog.lastDistributionDate).toBe('jeudi 15 octobre 2026');
    });

    it('describes the common place and schedule of the distributions', () => {
      const data = buildSubscriptionContractData(buildInput());

      expect(data.distributions.scheduleLabel).toBe('Le jeudi de 18h30 à 19h30');
      expect(data.distributions.placeLabel).toBe('Salle des fêtes, 1 place de la Mairie, 44000 Exempleville');
      expect(data.distributions.dates[0].date).toBe('03/09/2026');
    });

    it('omits the schedule when distributions do not share it', () => {
      const distributions = [...DISTRIBUTIONS];
      distributions[1] = { ...distributions[1], end: new Date(2026, 8, 17, 20, 0) };

      const data = buildSubscriptionContractData(buildInput({ subscriptionDistributions: distributions }));

      expect(data.distributions.scheduleLabel).toBeNull();
    });

    it('respects the vendor contact visibility', () => {
      const { vendor } = buildSubscriptionContractData(buildInput());

      expect(vendor).toMatchObject({
        name: 'Claire et Paul Martin',
        companyName: 'GAEC de la Chèvrerie',
        email: null,
        phone: '0600000003',
      });
    });

    it('computes the settlement, checks being made out to the vendor', () => {
      const data = buildSubscriptionContractData(
        buildInput({
          payments: [
            { date: new Date(2026, 9, 1), amount: 10, type: PaymentTypeId.transfer },
            { date: new Date(2026, 7, 28), amount: 20, type: PaymentTypeId.check },
          ],
        }),
      );

      expect(data.settlement).toMatchObject({
        contractTotal: 36.8,
        paidTotal: 30,
        remaining: 6.8,
        checkOrder: 'GAEC de la Chèvrerie',
      });
      expect(data.settlement.payments.map((payment) => payment.date)).toEqual(['28/08/2026', '01/10/2026']);
    });

    it('never shows a negative remaining amount', () => {
      const data = buildSubscriptionContractData(
        buildInput({ payments: [{ date: new Date(2026, 7, 28), amount: 100, type: PaymentTypeId.check }] }),
      );

      expect(data.settlement.remaining).toBe(0);
    });

    it('formats the header data', () => {
      const data = buildSubscriptionContractData(buildInput());

      expect(data.editionDate).toBe('01/12/2026');
      // 10:00 UTC = 11:00 in Paris (winter time)
      expect(data.editionTime).toBe('11h00');
      expect(data.catalog.firstDistributionDate).toBe('jeudi 3 septembre 2026');
      expect(data.catalog.description).toBe('Fromages fermiers');
      expect(data.members[0]).toEqual({
        name: 'Marc Lefebvre',
        addressLines: ['3 rue des Lilas', '44000 Exempleville'],
        email: 'marc@example.org',
        phone: '0600000002',
      });
    });
  });
});
