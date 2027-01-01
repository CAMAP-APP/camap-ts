import { Field, Float, Int, ObjectType, OmitType, registerEnumType } from '@nestjs/graphql';
import { Place } from './place.type';

/** How the position of a place was found when it was saved */
export enum PlaceLocation {
  /** the coordinates were given, or did not have to change */
  KEPT = 'KEPT',
  FOUND = 'FOUND',
  /** the town, not the street */
  APPROXIMATE = 'APPROXIMATE',
  NOT_FOUND = 'NOT_FOUND',
  UNAVAILABLE = 'UNAVAILABLE',
}
registerEnumType(PlaceLocation, { name: 'PlaceLocation' });

/** Place of a group, for its administrators */
@ObjectType()
export class GroupPlace extends OmitType(Place, ['group'] as const) {
  /** false when a distribution or a cycle uses the place: it would be deleted along with it */
  @Field()
  isDeletable: boolean;

  @Field(() => Int)
  distributionsCount: number;

  /** among distributionsCount */
  @Field(() => Int)
  upcomingDistributionsCount: number;
}

@ObjectType()
export class SavePlaceResult {
  @Field(() => GroupPlace)
  place: GroupPlace;

  @Field(() => PlaceLocation)
  location: PlaceLocation;
}

@ObjectType()
export class LocatedAddress {
  @Field(() => PlaceLocation)
  location: PlaceLocation;

  @Field(() => Float, { nullable: true })
  lat?: number;

  @Field(() => Float, { nullable: true })
  lng?: number;
}
