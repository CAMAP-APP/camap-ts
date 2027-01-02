import { Field, Float, Int, ObjectType, registerEnumType } from '@nestjs/graphql';

/** Why the participation of the vendor to a distribution cannot be changed */
export enum CatalogDistributionLock {
  /** the number of distributions of a classic contract is set by its subscriptions */
  SUBSCRIPTIONS = 'SUBSCRIPTIONS',
  NO_ORDER_DATES = 'NO_ORDER_DATES',
  /** the orders would close after the distribution, or open after they close */
  INVALID_ORDER_DATES = 'INVALID_ORDER_DATES',
  /** a past distribution stays in the history */
  PAST = 'PAST',
  /** a member would have paid more than their orders */
  REFUND = 'REFUND',
}
registerEnumType(CatalogDistributionLock, { name: 'CatalogDistributionLock' });

@ObjectType()
export class CatalogDistribution {
  @Field(() => Int)
  multiDistribId: number;

  /** null when the vendor does not participate */
  @Field(() => Int, { nullable: true })
  distributionId: number | null;

  @Field(() => Date)
  start: Date;

  @Field(() => Date)
  end: Date;

  @Field()
  placeName: string;

  /** Members with an order */
  @Field(() => Int)
  ordersCount: number;

  @Field(() => CatalogDistributionLock, { nullable: true })
  lock: CatalogDistributionLock | null;
}

@ObjectType()
export class CatalogDistributionsContact {
  @Field()
  name: string;

  @Field()
  email: string;
}

@ObjectType()
export class CatalogDistributions {
  @Field(() => Int)
  catalogId: number;

  @Field()
  vendorName: string;

  @Field()
  isClassic: boolean;

  /** Each date costs something to the members: none is added once they have subscribed */
  @Field()
  hasCommittedDates: boolean;

  /** Minimum of the orders of a variable contract over its duration, 0 without one */
  @Field(() => Float)
  catalogMinOrdersTotal: number;

  @Field()
  hasSubscriptions: boolean;

  /** Two members take turns: only the last dates can be removed, otherwise the next turns would be swapped */
  @Field(() => Int)
  alternatingSubscriptionsCount: number;

  /** Administrator of the group, who can create distributions */
  @Field(() => CatalogDistributionsContact, { nullable: true })
  contact: CatalogDistributionsContact | null;

  @Field(() => [CatalogDistribution])
  distributions: CatalogDistribution[];
}
