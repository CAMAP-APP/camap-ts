import { ForbiddenException, NotFoundException, UseGuards } from '@nestjs/common';
import { Args, Int, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { GqlAuthGuard } from '../../common/guards/gql-auth.guard';
import { UserGroupsService } from '../../groups/services/user-groups.service';
import { UserEntity } from '../../users/models/user.entity';
import { SubscriptionPaymentsService } from '../services/subscription-payments.service';
import { SubscriptionPayments } from '../types/subscription-payments.type';

@UseGuards(GqlAuthGuard)
@Resolver(() => SubscriptionPayments)
export class SubscriptionPaymentsResolver {
  constructor(
    private readonly subscriptionPaymentsService: SubscriptionPaymentsService,
    private readonly userGroupsService: UserGroupsService,
  ) {}

  /** Lisible par les gestionnaires du catalogue ou des membres, et par les membres de la souscription */
  @Query(() => SubscriptionPayments)
  async subscriptionPayments(
    @Args('subscriptionId', { type: () => Int }) subscriptionId: number,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<SubscriptionPayments> {
    const subscription = await this.subscriptionPaymentsService.findSubscription(subscriptionId);
    if (!subscription) throw new NotFoundException();

    const catalog = await subscription.catalog;
    const isManager =
      (await this.userGroupsService.canManageCatalog(currentUser, catalog)) ||
      (await this.userGroupsService.canManageMembers(currentUser, catalog.groupId));
    const isMember = [subscription.userId, subscription.userId2].includes(currentUser.id);
    if (!isManager && !isMember) {
      throw new ForbiddenException('You do not have the authorization to see the payments of this subscription');
    }
    return this.subscriptionPaymentsService.getPayments(subscription, isManager ? null : currentUser.id, new Date());
  }
}
