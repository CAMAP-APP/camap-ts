import { PaymentTypeId } from '../../payments/interfaces';
import { CatalogType } from '../../vendors/catalog.interface';
import { buildContractFileName } from './subscription-contract.resolver';
import { SubscriptionContractData } from './subscription-contract.interface';
import {
  buildContractDocDefinition,
  formatPrice,
  SubscriptionContractPdfRenderer,
} from './subscription-contract-pdf.renderer';

const buildData = (overrides: Partial<SubscriptionContractData> = {}): SubscriptionContractData => ({
  subscriptionId: 4821,
  kind: 'variableDistribution',
  editionDate: '01/12/2026',
  editionTime: '11h05',
  groupName: 'AMAP des Bords de Loire',
  groupLogo: null,
  vendorLogo: null,
  catalog: {
    name: 'Fromages de chèvre 2026-2027',
    type: CatalogType.TYPE_VARORDER,
    description: 'Fromages fermiers au lait cru.',
    firstDistributionDate: 'jeudi 3 septembre 2026',
    lastDistributionDate: 'jeudi 27 mai 2027',
  },
  members: [{ name: 'Marc Lefebvre', addressLines: ['3 rue des Lilas'], email: 'marc@example.org', phone: null }],
  vendor: {
    name: 'Claire et Paul Martin',
    companyName: 'GAEC de la Chèvrerie',
    companyNumber: '12345678900012',
    addressLines: ['12 route des Prés'],
    email: null,
    phone: '0600000003',
    city: 'Exempleville',
  },
  coordinator: { name: 'Julie Durand', addressLines: [], email: 'julie@example.org', phone: null },
  engagement: {
    hasAbsences: true,
    startDate: '03/09/2026',
    endDate: '27/05/2027',
    distributionsNb: 3,
    absencesNb: 1,
    effectiveDistributionsNb: 2,
    distribMinOrdersTotal: 10,
    catalogMinOrdersTotal: 200,
    catalogMinOrdersTotalIsProrated: true,
  },
  products: [{ name: 'Crottin frais', packaging: '1 pièce', unitPrice: 2.2, quantity: 2, subTotal: 4.4 }],
  totals: { productsSource: 'defaultOrder', perDistribution: 4.4, contractTotal: 8.8, isEstimated: true },
  distributions: {
    placeLabel: 'Salle des fêtes',
    scheduleLabel: 'Le jeudi de 18h30 à 19h30',
    dates: [
      { date: '03/09/2026', isAbsence: false },
      { date: '17/09/2026', isAbsence: true },
      { date: '01/10/2026', isAbsence: false },
    ],
  },
  settlement: {
    contractTotal: 8.8,
    paidTotal: 4.4,
    remaining: 4.4,
    shares: [],
    payments: [{ date: '28/08/2026', type: PaymentTypeId.check, amount: 4.4 }],
    checkOrder: 'GAEC de la Chèvrerie',
  },
  ...overrides,
});

const collectTexts = (node: unknown, texts: string[] = []): string[] => {
  if (typeof node === 'string') {
    texts.push(node);
  } else if (Array.isArray(node)) {
    node.forEach((child) => collectTexts(child, texts));
  } else if (node && typeof node === 'object') {
    Object.values(node as Record<string, unknown>).forEach((child) => collectTexts(child, texts));
  }
  return texts;
};

describe('SubscriptionContractPdfRenderer', () => {
  it('formats prices with a comma and the euro sign', () => {
    expect(formatPrice(12.7)).toBe('12,70 €');
  });

  it('renders every section of a variable contract with a minimum per distribution', () => {
    const texts = collectTexts(buildContractDocDefinition(buildData()).content);

    expect(texts).toEqual(
      expect.arrayContaining([
        "Contrat d'engagement",
        'Du jeudi 3 septembre 2026 au jeudi 27 mai 2027',
        'SOUSCRIPTEUR·TRICE',
        'PRODUCTEUR·RICE',
        'COORDINATEUR·RICE',
        'OBJET DU CONTRAT',
        'ENGAGEMENT',
        'Nb de distributions sur la période',
        "Nb d'absences modifiables",
        'Nb de distributions effectives',
        'Minimum sur la durée du contrat',
        'PRODUITS SOUSCRITS',
        'CALENDRIER DES DISTRIBUTIONS',
        'RÈGLEMENT',
        'Acompte',
        'Crottin frais',
        'GAEC de la Chèvrerie',
        'Fait à ........................................ le ....................',
        'Fait à Exempleville le 03/09/2026',
        '01/12/2026 à 11h05',
      ]),
    );
    expect(texts.some((text) => text.endsWith('Une régularisation est à prévoir en fin de contrat.'))).toBe(true);
    expect(texts.some((text) => text.includes('au prorata des distributions restantes'))).toBe(true);
    expect(texts).not.toContain('Contrat variable');
    expect(texts).not.toContain('AMAPIEN(NE)');
    expect(texts).not.toContain('Lu et approuvé');
    expect(texts.some((text) => text.startsWith('Moyens de paiement'))).toBe(false);
  });

  it('gives the share of each member when they share the payments', () => {
    const data = buildData();
    data.settlement.shares = [{ name: 'ZOLA Zoé', total: 5, remaining: 0.6 }];

    const texts = collectTexts(buildContractDocDefinition(data).content);

    expect(texts).toEqual(expect.arrayContaining(['Part de ZOLA Zoé', `${formatPrice(5)} (reste ${formatPrice(0.6)})`]));
  });

  it('puts the coordinator between the subscriber and the vendor', () => {
    const parties = buildContractDocDefinition(buildData()).content as unknown[];
    const titles = collectTexts(parties[2]).filter((text) => /^[A-ZÉ·]+$/.test(text));

    expect(titles).toEqual(['SOUSCRIPTEUR·TRICE', 'COORDINATEUR·RICE', 'PRODUCTEUR·RICE']);
  });

  it('renders a classic contract without note nor deposit', () => {
    const data = buildData({
      kind: 'classic',
      totals: { productsSource: 'defaultOrder', perDistribution: 4.4, contractTotal: 13.2, isEstimated: false },
    });
    data.catalog.type = CatalogType.TYPE_CONSTORDERS;

    const texts = collectTexts(buildContractDocDefinition(data).content);

    expect(texts).toContain('Total du contrat');
    expect(texts).not.toContain('Acompte');
    expect(texts).not.toContain('Contrat classique');
    expect(texts.some((text) => text.startsWith('Contrat variable : les quantités'))).toBe(false);
  });

  it('shows the recorded orders of a variable contract with a minimum over the duration', () => {
    const data = buildData({
      kind: 'variableCatalog',
      totals: { productsSource: 'orders', perDistribution: 0, contractTotal: 42, isEstimated: false },
    });
    data.engagement.distribMinOrdersTotal = null;

    const texts = collectTexts(buildContractDocDefinition(data).content);

    expect(texts).toContain('PRODUITS COMMANDÉS AU 01/12/2026');
    expect(texts).toContain('Qté totale');
    expect(texts).toContain('Acompte (total commandé)');
    expect(texts).not.toContain('Total par distribution');
    expect(
      texts.some(
        (text) =>
          text.startsWith('Contrat variable sans commande par défaut') &&
          text.includes(`(${formatPrice(200)}, montant au prorata des distributions restantes)`),
      ),
    ).toBe(true);
  });

  it('hides the absence rows when absences are not managed', () => {
    const data = buildData({ kind: 'variableCatalog' });
    data.engagement = { ...data.engagement, hasAbsences: false, absencesNb: 0, effectiveDistributionsNb: 3 };

    const texts = collectTexts(buildContractDocDefinition(data).content);

    expect(texts).toContain('Nb de distributions sur la période');
    expect(texts).not.toContain("Nb d'absences modifiables");
    expect(texts).not.toContain('Nb de distributions effectives');
    expect(texts).toContain('× 3 distributions');
  });

  it('renders an order form without engagement', () => {
    const data = buildData({
      kind: 'orderForm',
      totals: { productsSource: 'orders', perDistribution: 0, contractTotal: 29.5, isEstimated: false },
    });
    data.catalog.firstDistributionDate = 'mercredi 16 décembre 2026';
    data.catalog.lastDistributionDate = 'mercredi 16 décembre 2026';

    const definition = buildContractDocDefinition(data);
    const texts = collectTexts(definition.content);

    expect(texts).toContain('Bon de commande');
    expect(texts).not.toContain("Contrat d'engagement");
    expect(texts).toContain('Le mercredi 16 décembre 2026');
    expect(texts).not.toContain('ENGAGEMENT');
    expect(texts).toContain('Total commandé');
    expect(texts).toContain('Les quantités indiquées sont celles des commandes enregistrées dans CAMAP au 01/12/2026.');
    expect(texts.some((text) => text.includes("D'autres commandes"))).toBe(false);
    expect(definition.info?.title).toBe('Bon de commande – Fromages de chèvre 2026-2027');
  });

  it('handles a contract without description, coordinator, product nor payment', () => {
    const data = buildData({ coordinator: null, products: [] });
    data.catalog.description = null;
    data.settlement.payments = [];

    const texts = collectTexts(buildContractDocDefinition(data).content);

    expect(texts).not.toContain('OBJET DU CONTRAT');
    expect(texts).not.toContain('COORDINATEUR·RICE');
    expect(texts).toContain('Aucun produit souscrit.');
    expect(texts).toContain('Aucun paiement enregistré.');
  });

  it('gives the edition date and time in the footer', () => {
    const { footer } = buildContractDocDefinition(buildData());
    const texts = collectTexts(typeof footer === 'function' ? footer(1, 2, { width: 595, height: 842, orientation: 'portrait' }) : footer);

    expect(texts).toContain('Généré par CAMAP le 01/12/2026 à 11h05 · reflet de la souscription enregistrée · page 1/2');
  });

  it('produces a PDF document', async () => {
    const pdf = await new SubscriptionContractPdfRenderer().render(buildData());

    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(1000);
  });

  it('builds an ASCII file name', () => {
    expect(buildContractFileName(buildData())).toBe('contrat-fromages-de-chevre-2026-2027-marc-lefebvre.pdf');
    expect(buildContractFileName(buildData({ kind: 'orderForm' }))).toBe(
      'bon-de-commande-fromages-de-chevre-2026-2027-marc-lefebvre.pdf',
    );
  });
});
