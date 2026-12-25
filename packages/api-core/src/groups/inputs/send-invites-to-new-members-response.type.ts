import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType('SendInvitesToNewMembersResponse')
export class SendInvitesToNewMembersResponse {
  @Field(() => [String])
  withoutAccounts: string[]; // The email of each person

  @Field(() => [Int])
  withAccounts: number[]; // The User's id

  /** Comptes sans aucun groupe : invités, et non ajoutés, par importAndCreateMembers */
  @Field(() => [Int])
  invitedAccounts: number[]; // The User's id
}
