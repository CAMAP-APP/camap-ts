import { Field, Int, ObjectType } from '@nestjs/graphql';
import { VendorDisabledReason } from '../entities/vendor.entity';

/**
 * Producteur trouvé par une recherche dans toute la base :
 * limité aux informations publiques, sans email ni téléphone.
 */
@ObjectType()
export class VendorSearchResult {
  @Field(() => Int)
  id: number;

  @Field()
  name: string;

  @Field()
  city: string;

  @Field()
  zipCode: string;

  @Field(() => String, { nullable: true })
  image: string | null;

  @Field(() => VendorDisabledReason, { nullable: true })
  disabled: VendorDisabledReason | null;
}
