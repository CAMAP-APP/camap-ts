import { Field, Float, Int, ObjectType } from '@nestjs/graphql';
import { PaymentTypeId } from '../interfaces';

@ObjectType()
export class MassPaymentsMember {
  @Field()
  firstName: string;

  @Field()
  lastName: string;
}

/** Une ligne par membre qui paie : deux pour une souscription partagée (pas de champ `id`, il ne serait pas unique) */
@ObjectType()
export class MassPaymentsSubscription {
  @Field(() => Int)
  subscriptionId: number;

  @Field(() => Int)
  userId: number;

  /** Chaque membre de l'alternance paie ses paniers */
  @Field()
  isSplit: boolean;

  @Field(() => MassPaymentsMember)
  user: MassPaymentsMember;

  /** Membre avec qui la souscription est alternée */
  @Field(() => MassPaymentsMember, { nullable: true })
  user2: MassPaymentsMember | null;

  /** Jour de début (yyyy-MM-dd) */
  @Field()
  startDate: string;

  /** Jour de fin (yyyy-MM-dd) */
  @Field()
  endDate: string;

  /** Paiements moins commandes : négatif s'il reste une somme à payer */
  @Field(() => Float)
  balance: number;
}

/** Données de la page de saisie de paiements en masse d'un catalogue */
@ObjectType()
export class MassPaymentsForm {
  @Field(() => Int)
  catalogId: number;

  @Field(() => [PaymentTypeId])
  paymentTypes: PaymentTypeId[];

  @Field(() => [MassPaymentsSubscription])
  subscriptions: MassPaymentsSubscription[];
}
