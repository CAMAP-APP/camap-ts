import { PaymentTypeId } from '../../payments/interfaces';
import { CatalogType } from '../../vendors/catalog.interface';

/**
 * French labels of the subscription contract PDF.
 * api-core has no i18n mechanism for generated documents yet: keep every wording here.
 */
export const CONTRACT_LABELS = {
  title: "Contrat d'engagement",
  seasonFromTo: (from: string, to: string): string => `Du ${from} au ${to}`,
  member: 'Amapien(ne)',
  alternateWith: 'en alternance avec',
  vendor: 'Producteur·rice',
  coordinator: 'Coordinateur·rice',
  companyNumber: 'SIRET',
  description: 'Objet du contrat',
  engagement: 'Engagement',
  engagementPeriod: "Période d'engagement",
  periodFromTo: (from: string, to: string): string => `du ${from} au ${to}`,
  distributionsNb: 'Distributions sur la période',
  absencesNb: 'Absences',
  effectiveDistributionsNb: 'Distributions effectives',
  distribMinOrdersTotal: 'Minimum par distribution',
  catalogMinOrdersTotal: 'Minimum sur le contrat',
  editionDate: 'Contrat édité le',
  products: 'Produits souscrits',
  product: 'Produit',
  packaging: 'Conditionnement',
  unitPrice: 'Prix unitaire',
  quantityPerDistribution: 'Qté / distribution',
  subTotal: 'Sous-total',
  totalPerDistribution: 'Total par distribution',
  timesEffectiveDistributions: (nb: number): string => `× ${nb} distribution${nb > 1 ? 's' : ''} effective${nb > 1 ? 's' : ''}`,
  contractTotal: 'Total du contrat',
  contractTotalEstimated: 'Total du contrat (estimé)',
  variableContractNote:
    "Contrat variable : les quantités indiquées correspondent à la commande par défaut enregistrée dans CAMAP. Les commandes réelles peuvent varier d'une distribution à l'autre dans le respect des minimums ci-dessus.",
  noProducts: 'Aucun produit souscrit.',
  orderedProducts: (date: string): string => `Produits commandés au ${date}`,
  totalQuantity: 'Qté totale',
  orderedTotal: 'Total commandé',
  noDefaultOrderNote: (date: string, catalogMin: string | null): string =>
    "Contrat variable sans commande par défaut : les quantités indiquées sont celles des commandes enregistrées dans CAMAP " +
    `au ${date}. D'autres commandes pourront s'ajouter` +
    (catalogMin ? ` dans le respect du minimum sur le contrat (${catalogMin}).` : '.'),
  calendar: 'Calendrier des distributions',
  absenceLegend: '= absence déclarée',
  settlement: 'Règlement',
  alreadyPaid: 'Déjà versé',
  remaining: 'Reste à régler',
  allowedPaymentTypes: 'Moyens de paiement acceptés :',
  checkOrder: "Chèques à l'ordre de :",
  paymentDate: 'Date',
  paymentType: 'Moyen',
  paymentAmount: 'Montant',
  noPayment: 'Aucun paiement enregistré.',
  paymentsRecordedOn: (date: string): string => `Paiements enregistrés dans CAMAP au ${date}.`,
  madeAt: 'Fait à ........................................ le ....................',
  readAndApproved: 'Lu et approuvé',
  footerLeft: (subscriptionId: number, catalogName: string): string =>
    `Souscription n° ${subscriptionId} – ${catalogName}`,
  footerRight: (editionDate: string, page: number, pageCount: number): string =>
    `Généré par CAMAP le ${editionDate} · reflet de la souscription enregistrée · page ${page}/${pageCount}`,
  piece: 'pièce',
  pieces: 'pièces',
};

export const CATALOG_TYPE_LABELS: Record<CatalogType, string> = {
  [CatalogType.TYPE_CONSTORDERS]: 'Contrat classique',
  [CatalogType.TYPE_VARORDER]: 'Contrat variable',
};

export const PAYMENT_TYPE_LABELS: Record<PaymentTypeId, string> = {
  [PaymentTypeId.cash]: 'Espèces',
  [PaymentTypeId.check]: 'Chèque',
  [PaymentTypeId.transfer]: 'Virement',
  [PaymentTypeId.onthespot]: 'Paiement sur place',
  [PaymentTypeId.moneypot]: 'Cagnotte',
  [PaymentTypeId.cardTerminal]: 'Carte bancaire sur place',
};
