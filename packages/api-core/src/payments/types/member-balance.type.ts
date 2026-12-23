import { Field, Float, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class MemberBalance {
  @Field(() => Int)
  userId: number;

  @Field()
  firstName: string;

  @Field()
  lastName: string;

  @Field(() => Float)
  balance: number;
}
