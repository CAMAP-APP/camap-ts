import { Field, Float, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { CatalogType } from '../catalog.interface';

@ObjectType()
export class CatalogFormMember {
  @Field(() => Int)
  id: number;

  @Field()
  firstName: string;

  @Field()
  lastName: string;

  @Field(() => String, { nullable: true })
  firstName2: string | null;

  @Field(() => String, { nullable: true })
  lastName2: string | null;
}

@ObjectType()
export class CatalogFormMultiDistrib {
  @Field(() => Int)
  id: number;

  /** Jour de la distribution (yyyy-MM-dd) */
  @Field()
  day: string;

  @Field(() => Date)
  date: Date;

  /** Le producteur y est déjà inscrit pour ce catalogue */
  @Field()
  isParticipating: boolean;

  /** Période de commande : celle du catalogue s'il est inscrit, sinon celle prévue par défaut pour cette distribution */
  @Field(() => Date, { nullable: true })
  orderStartDate: Date | null;

  @Field(() => Date, { nullable: true })
  orderEndDate: Date | null;

  /** Dates prévues par défaut pour cette distribution, reprises quand le catalogue n'a pas de délai */
  @Field(() => Date, { nullable: true })
  defaultOrderStartDate: Date | null;

  @Field(() => Date, { nullable: true })
  defaultOrderEndDate: Date | null;
}

/**
 * Données du formulaire de catalogue, en création (valeurs par défaut) ou en modification.
 * Les dates sont des jours (yyyy-MM-dd), sans heure ni fuseau.
 */
@ObjectType()
export class CatalogForm {
  /** null à la création */
  @Field(() => Int, { nullable: true })
  id: number | null;

  @Field()
  name: string;

  @Field(() => CatalogType)
  type: CatalogType;

  @Field()
  vendorName: string;

  @Field()
  vendorCity: string;

  @Field(() => Int, { nullable: true })
  contactId: number | null;

  @Field()
  startDate: string;

  @Field()
  endDate: string;

  @Field(() => Int, { nullable: true })
  firstDistribId: number | null;

  @Field(() => String, { nullable: true })
  description: string | null;

  @Field()
  usersCanOrder: boolean;

  @Field()
  stockManagement: boolean;

  @Field()
  displayPricesOnGroupPage: boolean;

  @Field()
  notifyVendorOnOrderEnd: boolean;

  @Field()
  notifyContactOnOrderEnd: boolean;

  @Field()
  contractPdfEnabled: boolean;

  @Field(() => Int, { nullable: true })
  orderStartDaysBeforeDistrib: number | null;

  @Field(() => Int, { nullable: true })
  orderEndHoursBeforeDistrib: number | null;

  @Field(() => Float)
  distribMinOrdersTotal: number;

  @Field(() => Float)
  catalogMinOrdersTotal: number;

  /** Comptes clos : choix de l'AMAP, null pour la clôture automatique après la fin du catalogue */
  @Field(() => Boolean, { nullable: true })
  paymentsClosed: boolean | null;

  /** Première et dernière distributions du catalogue : ses dates doivent les contenir */
  @Field(() => String, { nullable: true })
  firstDistributionDay: string | null;

  @Field(() => String, { nullable: true })
  lastDistributionDay: string | null;

  /** Responsables possibles */
  @Field(() => [CatalogFormMember])
  members: CatalogFormMember[];

  /** Distributions du groupe, pour choisir la première du catalogue */
  @Field(() => [CatalogFormMultiDistrib])
  multiDistribs: CatalogFormMultiDistrib[];
}

export enum UpdateCatalogNotice {
  /** Contrat classique sans délai de fermeture : 72 h appliquées */
  DEFAULT_ORDER_END_APPLIED = 'DEFAULT_ORDER_END_APPLIED',
  /** Les distributions à venir ont pris le nouveau délai */
  DISTRIBUTIONS_ORDER_START_UPDATED = 'DISTRIBUTIONS_ORDER_START_UPDATED',
  DISTRIBUTIONS_ORDER_END_UPDATED = 'DISTRIBUTIONS_ORDER_END_UPDATED',
  MISSING_PRODUCT_STOCK = 'MISSING_PRODUCT_STOCK',
}

registerEnumType(UpdateCatalogNotice, { name: 'UpdateCatalogNotice' });

@ObjectType()
export class UpdateCatalogResult {
  @Field(() => CatalogForm)
  catalog: CatalogForm;

  /** À signaler à l'utilisateur après l'enregistrement */
  @Field(() => [UpdateCatalogNotice])
  notices: UpdateCatalogNotice[];
}
