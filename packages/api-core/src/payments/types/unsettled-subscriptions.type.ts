import { Field, Float, Int, ObjectType } from '@nestjs/graphql';
import { MassPaymentsMember } from './mass-payments-form.type';

/** Une ligne par membre débiteur : jusqu'à deux pour une souscription partagée (pas de champ `id`, non unique) */
@ObjectType()
export class UnsettledCatalogSubscription {
  @Field(() => Int)
  subscriptionId: number;

  @Field(() => Int)
  userId: number;

  @Field(() => MassPaymentsMember)
  user: MassPaymentsMember;

  /** Membre avec qui la souscription est alternée */
  @Field(() => MassPaymentsMember, { nullable: true })
  user2: MassPaymentsMember | null;

  /** Paiements moins commandes, toujours négatif */
  @Field(() => Float)
  balance: number;
}

/** Catalogue terminé dont au moins une souscription a un solde négatif */
@ObjectType()
export class UnsettledCatalog {
  @Field(() => Int)
  id: number;

  @Field()
  name: string;

  @Field()
  vendorName: string;

  /** Jour de début (yyyy-MM-dd) */
  @Field()
  startDate: string;

  /** Jour de fin (yyyy-MM-dd) */
  @Field()
  endDate: string;

  /** Somme des soldes négatifs : les trop-perçus ne sont pas déduits */
  @Field(() => Float)
  balance: number;

  /** Souscriptions dont le solde est négatif, par nom de membre */
  @Field(() => [UnsettledCatalogSubscription])
  subscriptions: UnsettledCatalogSubscription[];
}

/** Souscription d'un membre dont le solde est négatif */
@ObjectType()
export class MemberUnsettledSubscription {
  @Field(() => Int)
  id: number;

  @Field()
  catalogName: string;

  @Field()
  vendorName: string;

  /** Jour de début (yyyy-MM-dd) */
  @Field()
  startDate: string;

  /** Jour de fin (yyyy-MM-dd) */
  @Field()
  endDate: string;

  @Field()
  isEnded: boolean;

  /** Paiements moins commandes, toujours négatif */
  @Field(() => Float)
  balance: number;

  /** L'utilisateur connecté gère le catalogue : il a accès aux paiements de la souscription */
  @Field()
  canManagePayments: boolean;
}
