import { Field, Float, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class CatalogSummaryContact {
  @Field()
  name: string;

  @Field(() => String, { nullable: true })
  email: string | null;

  @Field(() => String, { nullable: true })
  phone: string | null;
}

@ObjectType()
export class CatalogSummaryDistribution {
  @Field(() => Int)
  distributionId: number;

  @Field(() => Date)
  start: Date;

  @Field(() => Date)
  end: Date;

  @Field()
  placeName: string;

  /** Members with an order */
  @Field(() => Int)
  ordersCount: number;

  @Field(() => Float)
  ordersTotal: number;

  /** Subscriptions without any basket on this date because of an absence */
  @Field(() => Int)
  absencesCount: number;

  /** null for a classic contract, whose orders are set by the subscriptions */
  @Field(() => Date, { nullable: true })
  orderEnd: Date | null;
}

/** What the members owe and have paid. paid - overpaid + due = total */
@ObjectType()
export class CatalogSummaryPayments {
  @Field(() => Float)
  ordersTotal: number;

  @Field(() => Float)
  paymentsTotal: number;

  /** Sum of what remains to be paid: what other members have overpaid is not deducted */
  @Field(() => Float)
  dueTotal: number;

  @Field(() => Float)
  overpaidTotal: number;

  @Field(() => Int)
  debtorsCount: number;

  @Field()
  areClosed: boolean;

  /** The contract is over, or nearly, and some members still have to pay */
  @Field()
  isOverdue: boolean;
}

@ObjectType()
export class CatalogSummaryVacancy {
  @Field(() => Int)
  multiDistribId: number;

  @Field(() => Date)
  start: Date;

  @Field(() => [String])
  roleNames: string[];
}

@ObjectType()
export class CatalogSummaryAbsences {
  /** Number of absences allowed to each subscription */
  @Field(() => Int)
  maxCount: number;

  /** yyyy-MM-dd */
  @Field()
  startDate: string;

  /** yyyy-MM-dd */
  @Field()
  endDate: string;
}

/** Where a catalog stands, for those who manage it */
@ObjectType()
export class CatalogSummary {
  @Field(() => Int)
  catalogId: number;

  @Field()
  isClassic: boolean;

  /** yyyy-MM-dd */
  @Field()
  startDate: string;

  /** yyyy-MM-dd */
  @Field()
  endDate: string;

  @Field()
  isEnded: boolean;

  /** Minimum of the orders of a variable contract on each distribution, 0 without one */
  @Field(() => Float)
  distribMinOrdersTotal: number;

  /** Minimum of the orders of a variable contract over its duration, 0 without one */
  @Field(() => Float)
  catalogMinOrdersTotal: number;

  /** null when no absence is allowed */
  @Field(() => CatalogSummaryAbsences, { nullable: true })
  absences: CatalogSummaryAbsences | null;

  @Field(() => CatalogSummaryContact, { nullable: true })
  contact: CatalogSummaryContact | null;

  /** To open the page of the contact in the group: null when the user may not see it, or when it does not exist */
  @Field(() => Int, { nullable: true })
  contactMemberId: number | null;

  @Field(() => CatalogSummaryContact)
  vendor: CatalogSummaryContact;

  /** To open the public page of the vendor: null when the vendor is disabled */
  @Field(() => Int, { nullable: true })
  vendorPageId: number | null;

  @Field(() => Int)
  activeProductsCount: number;

  @Field(() => Int)
  distributionsCount: number;

  @Field(() => Int)
  pastDistributionsCount: number;

  /** The one in progress, or else the next one */
  @Field(() => CatalogSummaryDistribution, { nullable: true })
  nextDistribution: CatalogSummaryDistribution | null;

  @Field(() => Int)
  subscriptionsCount: number;

  @Field(() => Int)
  alternatingSubscriptionsCount: number;

  @Field(() => CatalogSummaryPayments)
  payments: CatalogSummaryPayments;

  /** Upcoming distributions of the catalog without enough volunteers */
  @Field(() => [CatalogSummaryVacancy])
  vacancies: CatalogSummaryVacancy[];
}
