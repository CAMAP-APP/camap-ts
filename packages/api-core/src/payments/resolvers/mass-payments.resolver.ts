import { ForbiddenException, NotFoundException, UseGuards, ValidationPipe } from '@nestjs/common';
import { Args, Int, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { TransactionalMutation } from '../../common/decorators/transactional-mutation.decorator';
import { GqlAuthGuard } from '../../common/guards/gql-auth.guard';
import { UserGroupsService } from '../../groups/services/user-groups.service';
import { UserEntity } from '../../users/models/user.entity';
import { CatalogEntity } from '../../vendors/entities/catalog.entity';
import { MassPaymentsService } from '../services/mass-payments.service';
import { MassPaymentsForm } from '../types/mass-payments-form.type';
import { MassPaymentsInput } from '../types/mass-payments.input';

@UseGuards(GqlAuthGuard)
@Resolver(() => MassPaymentsForm)
export class MassPaymentsResolver {
  constructor(
    private readonly massPaymentsService: MassPaymentsService,
    private readonly userGroupsService: UserGroupsService,
  ) {}

  @Query(() => MassPaymentsForm)
  async massPaymentsForm(
    @Args('catalogId', { type: () => Int }) catalogId: number,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<MassPaymentsForm> {
    const catalog = await this.getManagedCatalog(currentUser, catalogId);
    return this.massPaymentsService.getForm(catalog.id);
  }

  /** Renvoie le nombre de paiements enregistrés. */
  @TransactionalMutation(() => Int)
  async recordMassPayments(
    @Args('catalogId', { type: () => Int }) catalogId: number,
    @Args({ name: 'input', type: () => MassPaymentsInput }, new ValidationPipe({ transform: true, whitelist: true }))
    input: MassPaymentsInput,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<number> {
    const catalog = await this.getManagedCatalog(currentUser, catalogId);
    return this.massPaymentsService.record(catalog, input.payments);
  }

  private async getManagedCatalog(currentUser: UserEntity, catalogId: number): Promise<CatalogEntity> {
    const catalog = await this.massPaymentsService.findCatalog(catalogId);
    if (!catalog) throw new NotFoundException();
    if (!(await this.userGroupsService.canManageCatalog(currentUser, catalog))) {
      throw new ForbiddenException('You do not have the authorization to manage this catalog');
    }
    return catalog;
  }
}
