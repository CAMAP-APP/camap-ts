import { Field, Float, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class CatalogStatsProduct {
  @Field(() => Int)
  productId: number;

  @Field()
  name: string;

  @Field(() => String, { nullable: true })
  ref: string | null;

  @Field(() => Float, { nullable: true })
  qt: number | null;

  @Field(() => Int, { nullable: true })
  unitType: number | null;

  /** Sold by weight or volume: the quantity is given in the unit of the product, not in items */
  @Field()
  isMeasured: boolean;

  @Field()
  active: boolean;

  /** In the unit of the product when it is measured, in items otherwise */
  @Field(() => Float)
  quantity: number;

  @Field(() => Float)
  distributedQuantity: number;

  @Field(() => Float)
  ordersTotal: number;

  /** Subscriptions with an order of this product */
  @Field(() => Int)
  subscriptionsCount: number;

  /** Distributions with an order of this product */
  @Field(() => Int)
  distributionsCount: number;
}

@ObjectType()
export class CatalogStatsDistribution {
  @Field(() => Int)
  distributionId: number;

  @Field(() => Date)
  start: Date;

  @Field()
  isPast: boolean;

  /** Members with an order */
  @Field(() => Int)
  ordersCount: number;

  @Field(() => Float)
  ordersTotal: number;

  /** Subscriptions without any basket on this date because of an absence */
  @Field(() => Int)
  absencesCount: number;
}

/** What has been ordered in a catalog, without the name of any member */
@ObjectType()
export class CatalogStats {
  @Field(() => Int)
  catalogId: number;

  @Field()
  catalogName: string;

  @Field()
  isClassic: boolean;

  @Field(() => Float)
  ordersTotal: number;

  /** Part of ordersTotal on the past distributions */
  @Field(() => Float)
  distributedTotal: number;

  /** Both members of an alternating subscription are counted */
  @Field(() => Int)
  membersCount: number;

  @Field(() => Int)
  subscriptionsCount: number;

  /** The active products, and the others when they have orders. The highest amounts first */
  @Field(() => [CatalogStatsProduct])
  products: CatalogStatsProduct[];

  /** In chronological order */
  @Field(() => [CatalogStatsDistribution])
  distributions: CatalogStatsDistribution[];
}
