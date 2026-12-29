import { ForbiddenException, UseGuards } from '@nestjs/common';
import { Args, Int, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { GqlAuthGuard } from '../../common/guards/gql-auth.guard';
import { UserGroupsService } from '../../groups/services/user-groups.service';
import { UserEntity } from '../../users/models/user.entity';
import { UnsettledSubscriptionsService } from '../services/unsettled-subscriptions.service';
import { UnsettledCatalog } from '../types/unsettled-subscriptions.type';

@UseGuards(GqlAuthGuard)
@Resolver(() => UnsettledCatalog)
export class UnsettledSubscriptionsResolver {
  constructor(
    private readonly unsettledSubscriptionsService: UnsettledSubscriptionsService,
    private readonly userGroupsService: UserGroupsService,
  ) {}

  /** Catalogues terminés du groupe, aux comptes non clos, ayant des soldes négatifs, parmi ceux que l'utilisateur gère */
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
}
