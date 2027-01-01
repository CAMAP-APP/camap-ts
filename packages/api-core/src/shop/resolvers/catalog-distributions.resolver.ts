import { ForbiddenException, NotFoundException, UseGuards } from '@nestjs/common';
import { Args, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { GqlAuthGuard } from '../../common/guards/gql-auth.guard';
import { UserGroupsService } from '../../groups/services/user-groups.service';
import { UserEntity } from '../../users/models/user.entity';
import { CatalogEntity } from '../../vendors/entities/catalog.entity';
import { CatalogsService } from '../../vendors/services/catalogs.service';
import { CatalogDistributionsService } from '../services/catalog-distributions.service';
import { CatalogDistributions } from '../types/catalog-distributions.type';

/** Distributions a catalog takes part in, for those who manage this catalog */
@UseGuards(GqlAuthGuard)
@Resolver(() => CatalogDistributions)
export class CatalogDistributionsResolver {
  constructor(
    private readonly catalogDistributionsService: CatalogDistributionsService,
    private readonly catalogsService: CatalogsService,
    private readonly userGroupsService: UserGroupsService,
  ) {}

  @Query(() => CatalogDistributions)
  async catalogDistributions(
    @Args({ name: 'catalogId', type: () => Int }) catalogId: number,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<CatalogDistributions> {
    return this.catalogDistributionsService.find(await this.getManagedCatalog(currentUser, catalogId));
  }

  @Mutation(() => CatalogDistributions)
  async updateCatalogDistributions(
    @Args({ name: 'catalogId', type: () => Int }) catalogId: number,
    @Args({ name: 'addedMultiDistribIds', type: () => [Int] }) addedMultiDistribIds: number[],
    @Args({ name: 'removedMultiDistribIds', type: () => [Int] }) removedMultiDistribIds: number[],
    @CurrentUser() currentUser: UserEntity,
  ): Promise<CatalogDistributions> {
    const catalog = await this.getManagedCatalog(currentUser, catalogId);
    await this.catalogDistributionsService.update(catalog, addedMultiDistribIds, removedMultiDistribIds);
    return this.catalogDistributionsService.find(catalog);
  }

  private async getManagedCatalog(currentUser: UserEntity, catalogId: number): Promise<CatalogEntity> {
    const catalog = await this.catalogsService.findOneById(catalogId);
    if (!catalog) throw new NotFoundException('Catalog not found');
    if (await this.userGroupsService.canManageCatalog(currentUser, catalog)) return catalog;
    throw new ForbiddenException('You are not allowed to manage this catalog');
  }
}
