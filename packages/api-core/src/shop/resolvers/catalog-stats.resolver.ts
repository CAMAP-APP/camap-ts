import { ForbiddenException, NotFoundException, UseGuards } from '@nestjs/common';
import { Args, Int, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { GqlAuthGuard } from '../../common/guards/gql-auth.guard';
import { UserGroupsService } from '../../groups/services/user-groups.service';
import { UserEntity } from '../../users/models/user.entity';
import { CatalogsService } from '../../vendors/services/catalogs.service';
import { CatalogStatsService } from '../services/catalog-stats.service';
import { CatalogStats } from '../types/catalog-stats.type';

@UseGuards(GqlAuthGuard)
@Resolver(() => CatalogStats)
export class CatalogStatsResolver {
  constructor(
    private readonly catalogStatsService: CatalogStatsService,
    private readonly catalogsService: CatalogsService,
    private readonly userGroupsService: UserGroupsService,
  ) {}

  @Query(() => CatalogStats)
  async catalogStats(
    @Args({ name: 'catalogId', type: () => Int }) catalogId: number,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<CatalogStats> {
    const catalog = await this.catalogsService.findOneById(catalogId);
    if (!catalog) throw new NotFoundException('Catalog not found');
    if (!(await this.userGroupsService.canManageCatalog(currentUser, catalog))) {
      throw new ForbiddenException('You are not allowed to manage this catalog');
    }
    return this.catalogStatsService.find(catalog);
  }
}
