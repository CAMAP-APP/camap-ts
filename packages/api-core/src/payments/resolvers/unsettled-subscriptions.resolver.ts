import { ForbiddenException, NotFoundException, UseGuards } from '@nestjs/common';
import { Args, Int, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { GqlAuthGuard } from '../../common/guards/gql-auth.guard';
import { UserGroupsService } from '../../groups/services/user-groups.service';
import { UserEntity } from '../../users/models/user.entity';
import { UnsettledSubscriptionsService } from '../services/unsettled-subscriptions.service';
import { MemberUnsettledSubscription, UnsettledCatalog } from '../types/unsettled-subscriptions.type';

@UseGuards(GqlAuthGuard)
@Resolver(() => UnsettledCatalog)
export class UnsettledSubscriptionsResolver {
  constructor(
    private readonly unsettledSubscriptionsService: UnsettledSubscriptionsService,
    private readonly userGroupsService: UserGroupsService,
  ) {}

  /** Catalogues terminés du groupe ayant des soldes négatifs, parmi ceux que l'utilisateur gère */
  @Query(() => [UnsettledCatalog])
  async unsettledCatalogs(
    @Args('groupId', { type: () => Int }) groupId: number,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<UnsettledCatalog[]> {
    const managedCatalogs = await this.userGroupsService.getManagedCatalogs(currentUser, groupId);
    if (managedCatalogs !== 'all' && managedCatalogs.length === 0) {
      throw new ForbiddenException('You do not have the authorization to manage the catalogs of this group');
    }
    return this.unsettledSubscriptionsService.findEndedCatalogs(groupId, managedCatalogs, new Date());
  }

  /** Contrats d'un membre dont le solde est négatif, terminés ou en cours : lisibles par lui-même et par les gestionnaires des membres */
  @Query(() => [MemberUnsettledSubscription])
  async memberUnsettledSubscriptions(
    @Args('groupId', { type: () => Int }) groupId: number,
    @Args('userId', { type: () => Int }) userId: number,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<MemberUnsettledSubscription[]> {
    const isOwnAccount = currentUser.id === userId;
    if (!isOwnAccount && !(await this.userGroupsService.canManageMembers(currentUser, groupId))) {
      throw new ForbiddenException('You do not have the authorization to manage the members of this group');
    }
    if (!(await this.userGroupsService.get(userId, groupId))) throw new NotFoundException();

    const managedCatalogs = await this.userGroupsService.getManagedCatalogs(currentUser, groupId);
    return this.unsettledSubscriptionsService.findByMember(groupId, userId, managedCatalogs, new Date());
  }
}
