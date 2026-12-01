import { Field, ObjectType } from '@nestjs/graphql';

/**
 * Printable PDF contract of a CSA subscription.
 * Sent through GraphQL (same origin as the front, behind the /graphql proxy) rather than a REST download.
 */
@ObjectType()
export class SubscriptionContractFile {
  @Field()
  fileName: string;

  @Field()
  contentBase64: string;
}
