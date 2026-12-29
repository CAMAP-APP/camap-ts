import { ForbiddenException, UseGuards } from '@nestjs/common';
import { Args, Int, Query, Resolver } from '@nestjs/graphql';
import { userSortCompare } from 'camap-common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { GqlAuthGuard } from '../../common/guards/gql-auth.guard';
import { UserGroupsService } from '../../groups/services/user-groups.service';
import { UserEntity } from '../../users/models/user.entity';
import { PaymentsService } from '../services/payments.service';
import { MemberBalance } from '../types/member-balance.type';

@UseGuards(GqlAuthGuard)
@Resolver(() => MemberBalance)
export class MemberBalancesResolver {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly userGroupsService: UserGroupsService,
  ) {}

  /** Soldes de tous les membres du groupe, calculés à partir des commandes et des paiements, et non du solde enregistré */
  @Query(() => [MemberBalance])
  async memberBalances(
    @Args('groupId', { type: () => Int }) groupId: number,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<MemberBalance[]> {
    if (!(await this.userGroupsService.canManageMembers(currentUser, groupId))) {
      throw new ForbiddenException('You do not have the authorization to manage the members of this group');
    }

    const [members, balances] = await Promise.all([
      this.userGroupsService.findAllUsersOfGroupId(groupId),
      this.paymentsService.getGroupBalances(groupId),
    ]);
    return members
      .sort(userSortCompare)
      .map(({ id, firstName, lastName }) => ({ userId: id, firstName, lastName, balance: balances.get(id) ?? 0 }));
  }
}
