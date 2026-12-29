import { Field, Float, Int, ObjectType } from '@nestjs/graphql';
import { MassPaymentsMember } from './mass-payments-form.type';

@ObjectType()
export class MyContractsMembership {
  /** L'adhésion est à jour pour la période en cours */
  @Field()
  isValid: boolean;

  /** Période en cours, ex. « 2026-2027 » */
  @Field()
  periodName: string;
}

/** Droit de gestion de l'utilisateur dans le groupe */
@ObjectType()
export class MyContractsRight {
  /** Valeur de l'enum UserRight */
  @Field()
  right: string;

  /** Pour la gestion des catalogues : null si le droit porte sur tous les catalogues */
  @Field(() => Int, { nullable: true })
  catalogId: number | null;

  /** null si le droit porte sur tous les catalogues, ou si le catalogue a été supprimé */
  @Field(() => String, { nullable: true })
  catalogName: string | null;
}

@ObjectType()
export class MyContract {
  /** Id de la souscription */
  @Field(() => Int)
  id: number;

  @Field(() => Int)
  catalogId: number;

  @Field()
  catalogName: string;

  @Field()
  vendorName: string;

  /** Adresse du logo du producteur */
  @Field(() => String, { nullable: true })
  vendorImage: string | null;

  /** Contrat classique : les commandes sont les mêmes à chaque distribution */
  @Field()
  isConstantOrders: boolean;

  @Field()
  contractPdfEnabled: boolean;

  /** L'utilisateur connecté gère le catalogue : il a accès aux paiements de la souscription */
  @Field()
  canManagePayments: boolean;

  /** Jour de début (yyyy-MM-dd) */
  @Field()
  startDate: string;

  /** Jour de fin (yyyy-MM-dd) */
  @Field()
  endDate: string;

  /** L'utilisateur est le titulaire de la souscription, et non le second membre d'une souscription alternée */
  @Field()
  isHolder: boolean;

  @Field(() => MassPaymentsMember)
  user: MassPaymentsMember;

  /** Membre avec qui la souscription est alternée */
  @Field(() => MassPaymentsMember, { nullable: true })
  user2: MassPaymentsMember | null;

  /** Chaque membre de l'alternance paie ses paniers */
  @Field()
  isSplit: boolean;

  /** Paiements moins commandes : part de l'utilisateur si la souscription est partagée, sinon solde du contrat */
  @Field(() => Float)
  balance: number;

  /** Comptes clos : le solde n'est plus compté dans le solde global */
  @Field()
  paymentsClosed: boolean;

  /** L'utilisateur est le titulaire et a au moins une absence qu'il peut encore déplacer */
  @Field()
  canMoveAbsences: boolean;
}

/** Une page des contrats terminés d'un membre */
@ObjectType()
export class EndedContracts {
  /** Nombre de contrats correspondant au filtre, toutes pages confondues */
  @Field(() => Int)
  total: number;

  @Field(() => Int)
  pageSize: number;

  @Field(() => [MyContract])
  contracts: MyContract[];
}

/** Données de la page « Mes contrats » de l'utilisateur connecté */
@ObjectType()
export class MyContracts {
  @Field(() => Int)
  userId: number;

  /** Solde global dans le groupe : contrats dont les comptes ne sont pas clos */
  @Field(() => Float)
  balance: number;

  /** null si le groupe ne gère pas les adhésions */
  @Field(() => MyContractsMembership, { nullable: true })
  membership: MyContractsMembership | null;

  /** Vide pour un membre sans droit de gestion */
  @Field(() => [MyContractsRight])
  rights: MyContractsRight[];

  /** Contrats en cours ou à venir */
  @Field(() => [MyContract])
  contracts: MyContract[];
}
