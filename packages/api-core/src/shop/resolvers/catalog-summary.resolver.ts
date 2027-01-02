import { ForbiddenException, NotFoundException, UseGuards } from '@nestjs/common';
import { Args, Int, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { GqlAuthGuard } from '../../common/guards/gql-auth.guard';
import { UserGroupsService } from '../../groups/services/user-groups.service';
import { UserEntity } from '../../users/models/user.entity';
import { CatalogsService } from '../../vendors/services/catalogs.service';
import { CatalogSummaryService } from '../services/catalog-summary.service';
import { CatalogSummary } from '../types/catalog-summary.type';

@UseGuards(GqlAuthGuard)
@Resolver(() => CatalogSummary)
export class CatalogSummaryResolver {
  constructor(
    private readonly catalogSummaryService: CatalogSummaryService,
    private readonly catalogsService: CatalogsService,
    private readonly userGroupsService: UserGroupsService,
  ) {}

  @Query(() => CatalogSummary)
  async catalogSummary(
    @Args({ name: 'catalogId', type: () => Int }) catalogId: number,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<CatalogSummary> {
    const catalog = await this.catalogsService.findOneById(catalogId);
    if (!catalog) throw new NotFoundException('Catalog not found');
    if (!(await this.userGroupsService.canManageCatalog(currentUser, catalog))) {
      throw new ForbiddenException('You are not allowed to manage this catalog');
    }
    return this.catalogSummaryService.find(catalog, currentUser);
  }
}
