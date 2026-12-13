import { Field, ObjectType } from '@nestjs/graphql';
import { UserPreview } from './user-preview.type';

/**
 * Account found when importing members: only what the import needs to match
 * a line with an existing user.
 */
@ObjectType()
export class ExistingAccount extends UserPreview {
  @Field()
  email: string;

  @Field({ nullable: true })
  email2?: string;
}
