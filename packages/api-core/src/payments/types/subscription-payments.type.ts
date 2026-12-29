import { Field, Float, Int, ObjectType } from '@nestjs/graphql';
import { MassPaymentsMember } from './mass-payments-form.type';

@ObjectType()
export class SubscriptionPayment {
  @Field(() => Int)
  id: number;

  /** Jour du paiement (yyyy-MM-dd) */
  @Field()
  date: string;

  @Field()
  label: string;

  /** Moyen de paiement (PaymentTypeId, ou une ancienne valeur) */
  @Field(() => String, { nullable: true })
  type: string | null;

  @Field(() => Float)
  amount: number;
}

/** Commandes et paiements d'un membre pour une souscription */
@ObjectType()
export class SubscriptionPaymentsShare {
  @Field(() => Int)
  userId: number;

  @Field(() => MassPaymentsMember)
  user: MassPaymentsMember;

  @Field(() => Float)
  ordersTotal: number;

  @Field(() => Float)
  balance: number;

  /** Le membre paie une autre souscription non terminée du même producteur */
  @Field()
  canTransferBalance: boolean;

  @Field(() => [SubscriptionPayment])
  payments: SubscriptionPayment[];
}

@ObjectType()
export class SubscriptionPayments {
  @Field(() => Int)
  subscriptionId: number;

  @Field(() => Int)
  catalogId: number;

  @Field()
  catalogName: string;

  @Field()
  vendorName: string;

  /** Chaque membre de l'alternance paie ses paniers */
  @Field()
  isSplit: boolean;

  /** Une seule part si la souscription n'est pas partagée, ou si l'utilisateur ne peut voir que la sienne */
  @Field(() => [SubscriptionPaymentsShare])
  shares: SubscriptionPaymentsShare[];
}
