import { ForbiddenException, HttpException, HttpStatus, UseGuards, ValidationPipe } from '@nestjs/common';
import { Args, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { GqlAuthGuard } from '../../common/guards/gql-auth.guard';
import { RateLimiter } from '../../geocoding/rate-limiter';
import { UserGroupsService } from '../../groups/services/user-groups.service';
import { UserEntity } from '../../users/models/user.entity';
import { GroupPlacesService } from '../services/group-places.service';
import { GroupPlace, LocatedAddress, SavePlaceResult } from '../types/group-place.type';
import { PlaceAddressInput, PlaceInput } from '../types/place.input';

const validateInput = new ValidationPipe({ transform: true, whitelist: true });

/** For this process, all users together: protects the geocoding services */
const LOCATED_ADDRESSES_PER_MINUTE = 60;

/** Places of a group, managed by its administrators only */
@UseGuards(GqlAuthGuard)
@Resolver(() => GroupPlace)
export class GroupPlacesResolver {
  private readonly rateLimiter = new RateLimiter(LOCATED_ADDRESSES_PER_MINUTE, 60 * 1000);

  constructor(
    private readonly groupPlacesService: GroupPlacesService,
    private readonly userGroupsService: UserGroupsService,
  ) {}

  @Query(() => [GroupPlace])
  async groupPlaces(
    @Args({ name: 'groupId', type: () => Int }) groupId: number,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<GroupPlace[]> {
    await this.checkIsGroupAdmin(currentUser, groupId);
    return this.groupPlacesService.findByGroup(groupId);
  }

  /** Position of an address, to check it on a map before saving a place or a vendor */
  @Query(() => LocatedAddress)
  async locateAddress(
    @Args({ name: 'address', type: () => PlaceAddressInput }, validateInput) address: PlaceAddressInput,
  ): Promise<LocatedAddress> {
    if (!this.rateLimiter.tryAcquire()) {
      throw new HttpException('tooManyAddressSearches', HttpStatus.TOO_MANY_REQUESTS);
    }
    return this.groupPlacesService.locateOrTown(address);
  }

  @Mutation(() => SavePlaceResult)
  async createPlace(
    @Args({ name: 'groupId', type: () => Int }) groupId: number,
    @Args({ name: 'input', type: () => PlaceInput }, validateInput) input: PlaceInput,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<SavePlaceResult> {
    await this.checkIsGroupAdmin(currentUser, groupId);
    return this.groupPlacesService.create(groupId, input);
  }

  @Mutation(() => SavePlaceResult)
  async updatePlace(
    @Args({ name: 'id', type: () => Int }) id: number,
    @Args({ name: 'input', type: () => PlaceInput }, validateInput) input: PlaceInput,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<SavePlaceResult> {
    const place = await this.groupPlacesService.findOne(id);
    await this.checkIsGroupAdmin(currentUser, place.groupId);
    return this.groupPlacesService.update(place, input);
  }

  /** A place used by distributions is only deleted once they are moved to another place of the group. */
  @Mutation(() => Int)
  async deletePlace(
    @Args({ name: 'id', type: () => Int }) id: number,
    @Args({ name: 'moveToPlaceId', type: () => Int, nullable: true }) moveToPlaceId: number | null,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<number> {
    // the group of the place, never a group of the request
    const { groupId } = await this.groupPlacesService.findOne(id);
    await this.checkIsGroupAdmin(currentUser, groupId);
    await this.groupPlacesService.delete(id, moveToPlaceId);
    return id;
  }

  private async checkIsGroupAdmin(currentUser: UserEntity, groupId: number): Promise<void> {
    if (await this.userGroupsService.isGroupAdmin(currentUser, groupId)) return;
    throw new ForbiddenException('You are not allowed to manage the places of this group');
  }
}
