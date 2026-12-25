import { Field, Int, ObjectType } from '@nestjs/graphql';
import { GroupDisabledReason } from '../entities/group.entity';

@ObjectType()
export class GroupPreview {
  @Field(() => Int)
  id: number;

  @Field()
  name: string;

  @Field()
  currencyCode: String;

  @Field(() => Int)
  flags: number;

  @Field(() => Int)
  betaFlags: number;

  @Field({ nullable: true })
  extUrl?: string;

  @Field(() => GroupDisabledReason, { nullable: true })
  disabled?: GroupDisabledReason;
}
