import { Field, ObjectType, registerEnumType } from '@nestjs/graphql';

/** Raison pour laquelle un catalogue n'apparaît pas dans les commandes ouvertes de l'accueil */
export enum CatalogHiddenReason {
  ONLINE_ORDERS_DISABLED = 'ONLINE_ORDERS_DISABLED',
  NOT_STARTED = 'NOT_STARTED',
  ENDED = 'ENDED',
  /** Les commandes de la prochaine distribution ne sont pas encore ouvertes */
  ORDERS_NOT_OPEN_YET = 'ORDERS_NOT_OPEN_YET',
  /** Des distributions restent à venir, mais leurs commandes sont closes */
  ORDERS_CLOSED = 'ORDERS_CLOSED',
  NO_UPCOMING_DISTRIBUTION = 'NO_UPCOMING_DISTRIBUTION',
}

registerEnumType(CatalogHiddenReason, { name: 'CatalogHiddenReason' });

@ObjectType()
export class CatalogHomeVisibility {
  @Field()
  visible: boolean;

  /** Vide si le catalogue est visible */
  @Field(() => [CatalogHiddenReason])
  hiddenReasons: CatalogHiddenReason[];

  @Field()
  startDate: Date;

  @Field()
  endDate: Date;

  /** Prochaine ouverture des commandes, avec la raison ORDERS_NOT_OPEN_YET */
  @Field(() => Date, { nullable: true })
  nextOrdersOpening: Date | null;
}
