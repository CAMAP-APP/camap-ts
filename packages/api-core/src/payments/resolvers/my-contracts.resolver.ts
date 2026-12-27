import { ForbiddenException, NotFoundException, UseGuards } from '@nestjs/common';
import { Args, Int, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { GqlAuthGuard } from '../../common/guards/gql-auth.guard';
import { UserGroupsService } from '../../groups/services/user-groups.service';
import { UserEntity } from '../../users/models/user.entity';
import { MyContractsService } from '../services/my-contracts.service';
import { EndedContracts, MyContract, MyContracts } from '../types/my-contracts.type';

@UseGuards(GqlAuthGuard)
@Resolver(() => MyContracts)
export class MyContractsResolver {
  constructor(
    private readonly myContractsService: MyContractsService,
    private readonly userGroupsService: UserGroupsService,
  ) {}

  /** Contrats, solde, adhésion et droits de l'utilisateur connecté dans un de ses groupes */
  @Query(() => MyContracts)
  async myContracts(
    @Args('groupId', { type: () => Int }) groupId: number,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<MyContracts> {
    const userGroup = await this.userGroupsService.get(currentUser, groupId);
    if (!userGroup) throw new ForbiddenException('You are not a member of this group');

    const managedCatalogs = await this.userGroupsService.getManagedCatalogs(currentUser, groupId);
    return this.myContractsService.getMyContracts(userGroup, managedCatalogs, new Date());
  }

  /** Contrats en cours d'un membre, pour les gestionnaires des membres du groupe */
  @Query(() => [MyContract])
  async memberContracts(
    @Args('groupId', { type: () => Int }) groupId: number,
    @Args('userId', { type: () => Int }) userId: number,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<MyContract[]> {
    if (!(await this.userGroupsService.canManageMembers(currentUser, groupId))) {
      throw new ForbiddenException('You do not have the authorization to manage the members of this group');
    }
    if (!(await this.userGroupsService.get(userId, groupId))) throw new NotFoundException();

    const managedCatalogs = await this.userGroupsService.getManagedCatalogs(currentUser, groupId);
    return this.myContractsService.getContracts(userId, groupId, managedCatalogs, new Date());
  }

  /** Contrats terminés d'un membre, page par page : lisibles par lui-même et par les gestionnaires des membres */
  @Query(() => EndedContracts)
  async endedContracts(
    @Args('groupId', { type: () => Int }) groupId: number,
    @Args('userId', { type: () => Int }) userId: number,
    @Args('page', { type: () => Int, description: 'La première page est 0' }) page: number,
    @Args('onlyUnbalanced', { defaultValue: false, description: 'Seulement les soldes non nuls' }) onlyUnbalanced: boolean,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<EndedContracts> {
    const isOwnAccount = currentUser.id === userId;
    if (!isOwnAccount && !(await this.userGroupsService.canManageMembers(currentUser, groupId))) {
      throw new ForbiddenException('You do not have the authorization to manage the members of this group');
    }
    if (!(await this.userGroupsService.get(userId, groupId))) throw new NotFoundException();

    const managedCatalogs = await this.userGroupsService.getManagedCatalogs(currentUser, groupId);
    const filter = { page, onlyUnbalanced };
    return this.myContractsService.getEndedContracts(userId, groupId, filter, managedCatalogs, new Date());
  }
}
