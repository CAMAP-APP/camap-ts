import { Field, Float, Int, ObjectType } from '@nestjs/graphql';

/**
 * A product as written in a CSV export : raw price (without catalog fees)
 * and image URL only when the product has its own image.
 */
@ObjectType()
export class ExportedProduct {
  @Field()
  name: string;

  @Field(() => Float)
  price: number;

  @Field(() => String, { nullable: true })
  ref: string | null;

  @Field(() => String, { nullable: true })
  desc: string | null;

  @Field(() => Float)
  vat: number;

  @Field(() => Float, { nullable: true })
  qt: number | null;

  @Field(() => Int, { nullable: true })
  unitType: number | null;

  @Field()
  organic: boolean;

  @Field()
  bulk: boolean;

  @Field()
  variablePrice: boolean;

  @Field()
  active: boolean;

  /** Path of the product image (/file/<id>_<sign>), null if the product has no image */
  @Field(() => String, { nullable: true })
  imagePath: string | null;
}
