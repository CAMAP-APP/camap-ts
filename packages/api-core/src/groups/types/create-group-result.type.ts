import { Field, Int, ObjectType } from '@nestjs/graphql';
import { PlaceLocation } from '../../places/types/group-place.type';

@ObjectType()
export class CreateGroupResult {
  @Field(() => Int)
  groupId: number;

  /** How the position of the place was found: a group is created even without it. */
  @Field(() => PlaceLocation)
  location: PlaceLocation;
}
