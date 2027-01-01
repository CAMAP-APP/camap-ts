import { Field, Float, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class AddressSuggestion {
  /** Unique among the suggestions of a search */
  @Field()
  label: string;

  @Field(() => Float)
  lat: number;

  @Field(() => Float)
  lng: number;
}
