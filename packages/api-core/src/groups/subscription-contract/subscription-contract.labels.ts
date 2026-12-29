import { PaymentTypeId } from '../../payments/interfaces';

/**
 * French labels of the subscription contract PDF.
 * api-core has no i18n mechanism for generated documents yet: keep every wording here.
 */
export const CONTRACT_LABELS = {
  title: "Contrat d'engagement",
  orderFormTitle: 'Bon de commande',
  seasonFromTo: (from: string, to: string): string => `Du ${from} au ${to}`,
  singleDistribution: (date: string): string => `Le ${date}`,
  member: 'Souscripteur·trice',
  alternateWith: 'en alternance avec',
  vendor: 'Producteur·rice',
  coordinator: 'Coordinateur·rice',
  companyNumber: 'SIRET',
  description: 'Objet du contrat',
  engagement: 'Engagement',
  engagementPeriod: "Période d'engagement",
  periodFromTo: (from: string, to: string): string => `du ${from} au ${to}`,
  distributionsNb: 'Nb de distributions sur la période',
  absencesNb: "Nb d'absences modifiables",
  effectiveDistributionsNb: 'Nb de distributions effectives',
  distribMinOrdersTotal: 'Minimum par distribution',
  catalogMinOrdersTotal: 'Minimum sur la durée du contrat',
  proratedMinimum: 'au prorata des distributions restantes',
  editionDate: 'Contrat édité le',
  dateAtTime: (date: string, time: string): string => `${date} à ${time}`,
  products: 'Produits souscrits',
  product: 'Produit',
  packaging: 'Conditionnement',
  unitPrice: 'Prix unitaire',
  quantityPerDistribution: 'Qté / distribution',
  subTotal: 'Sous-total',
  totalPerDistribution: 'Total par distribution',
  timesEffectiveDistributions: (nb: number): string => `× ${nb} distribution${nb > 1 ? 's' : ''} effective${nb > 1 ? 's' : ''}`,
  timesDistributions: (nb: number): string => `× ${nb} distribution${nb > 1 ? 's' : ''}`,
  contractTotal: 'Total du contrat',
  deposit: 'Acompte',
  depositOrdered: 'Acompte (total commandé)',
  variableContractNote:
    "Contrat variable : les quantités indiquées correspondent à la commande par défaut enregistrée dans CAMAP. Les commandes réelles peuvent varier d'une distribution à l'autre dans le respect des minimums ci-dessus. Une régularisation est à prévoir en fin de contrat.",
  noProducts: 'Aucun produit souscrit.',
  orderedProducts: (date: string): string => `Produits commandés au ${date}`,
  totalQuantity: 'Qté totale',
  orderedTotal: 'Total commandé',
  noDefaultOrderNote: (date: string, catalogMin: string | null, isProrated: boolean): string =>
    "Contrat variable sans commande par défaut : les quantités indiquées sont celles des commandes enregistrées dans CAMAP " +
    `au ${date}. D'autres commandes pourront s'ajouter` +
    (catalogMin
      ? ` dans le respect du minimum sur la durée du contrat (${catalogMin}${isProrated ? ', montant au prorata des distributions restantes' : ''}).`
      : '.') +
    ' Une régularisation est à prévoir en fin de contrat.',
  orderFormNote: (date: string): string =>
    `Les quantités indiquées sont celles des commandes enregistrées dans CAMAP au ${date}.`,
  calendar: 'Calendrier des distributions',
  absenceLegend: '= absence déclarée',
  settlement: 'Règlement',
  alreadyPaid: 'Déjà versé',
  remaining: 'Reste à régler',
  shareOf: (name: string): string => `Part de ${name}`,
  shareRemaining: (amount: string): string => `reste ${amount}`,
  checkOrder: "Chèques à l'ordre de :",
  paymentDate: 'Date',
  paymentType: 'Moyen',
  paymentAmount: 'Montant',
  noPayment: 'Aucun paiement enregistré.',
  paymentsRecordedOn: (date: string): string => `Paiements enregistrés dans CAMAP au ${date}.`,
  madeAt: (place: string | null, date: string | null): string =>
    `Fait à ${place ?? '........................................'} le ${date ?? '....................'}`,
  footerLeft: (subscriptionId: number, catalogName: string): string =>
    `Souscription n° ${subscriptionId} – ${catalogName}`,
  footerRight: (editionDate: string, editionTime: string, page: number, pageCount: number): string =>
    `Généré par CAMAP le ${editionDate} à ${editionTime} · reflet de la souscription enregistrée · page ${page}/${pageCount}`,
  piece: 'pièce',
  pieces: 'pièces',
};

export const PAYMENT_TYPE_LABELS: Record<PaymentTypeId, string> = {
  [PaymentTypeId.cash]: 'Espèces',
  [PaymentTypeId.check]: 'Chèque',
  [PaymentTypeId.transfer]: 'Virement',
  [PaymentTypeId.onthespot]: 'Paiement sur place',
  [PaymentTypeId.moneypot]: 'Cagnotte',
  [PaymentTypeId.cardTerminal]: 'Carte bancaire sur place',
};
