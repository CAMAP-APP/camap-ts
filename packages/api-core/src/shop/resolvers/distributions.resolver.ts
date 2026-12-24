import { ForbiddenException, NotFoundException, UseGuards } from '@nestjs/common';
import { Args, Int, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { zonedTimeToUtc } from 'date-fns-tz';
import { TZ_PARIS } from '../../common/constants';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { GqlAuthGuard } from '../../common/guards/gql-auth.guard';
import { UserGroupsService } from '../../groups/services/user-groups.service';
import { VolunteersService } from '../../groups/services/volunteers.service';
import { OrdersService } from '../../payments/services/orders.service';
import { UserEntity } from '../../users/models/user.entity';
import { DistributionEntity } from '../entities/distribution.entity';
import { MultiDistribEntity } from '../entities/multi-distrib.entity';
import { DistributionsService } from '../services/distributions.service';
import { MultiDistribsService } from '../services/multi-distribs.service';
import { Distribution } from '../types/distribution.type';
import { MultiDistrib } from '../types/multi-distrib.type';
import { UserOrder } from '../types/user-order.type';
import { Catalog } from 'src/vendors/types/catalog.type';
import { Place } from 'src/places/types/place.type';
import { CatalogsService } from 'src/vendors/services/catalogs.service';
import { PlacesService } from 'src/places/services/places.service';
import { CatalogEntity } from 'src/vendors/entities/catalog.entity';

@Resolver(() => Distribution)
export class DistributionsResolver {
  constructor(
    private readonly distributionsService: DistributionsService,
    private readonly multiDistribsService: MultiDistribsService,
    private readonly ordersService: OrdersService,
    private readonly catalogService: CatalogsService,
    private readonly placeService: PlacesService,
    private readonly userGroupsService: UserGroupsService,
    private readonly volunteersService: VolunteersService,
  ) {}

  /**
   * QUERIES
   */

  @UseGuards(GqlAuthGuard)
  @Query(() => Distribution)
  async distribution(@Args({ name: 'id', type: () => Int }) id: number) {
    const distribution = await this.distributionsService.findOneDistribution(id);

    if (!distribution) {
      throw new NotFoundException();
    }

    return distribution;
  }

  /**
   * RESOLVE FIELDS
   */

  @ResolveField(() => Date)
  date(
    @Parent()
    parent: Distribution & Pick<DistributionEntity, 'raw_date'>,
  ) {
    return zonedTimeToUtc(parent.raw_date, TZ_PARIS);
  }

  @ResolveField(() => Date)
  end(@Parent() parent: Distribution & Pick<DistributionEntity, 'raw_end'>) {
    return zonedTimeToUtc(parent.raw_end, TZ_PARIS);
  }

  @ResolveField(() => Date)
  orderStartDate(
    @Parent()
    parent: Distribution & Pick<DistributionEntity, 'raw_orderStartDate'>,
  ) {
    return isNaN(parent.raw_orderStartDate.getTime()) ? new Date(0) : zonedTimeToUtc(parent.raw_orderStartDate, TZ_PARIS);
  }

  @ResolveField(() => Date)
  orderEndDate(
    @Parent() parent: Distribution & Pick<DistributionEntity, 'raw_orderEndDate'>,
  ) {
    return zonedTimeToUtc(parent.raw_orderEndDate, TZ_PARIS);
  }

  @ResolveField(() => Catalog)
  async catalog(
    @Parent() parent: Distribution & { catalog?: Promise<CatalogEntity> },
  ) {
    if (parent.catalog) {
      return parent.catalog;
    }
    return await this.catalogService.findOneById(parent.catalogId);
  }

  @ResolveField(() => Place)
  async place(
    @Parent() parent: Distribution & { place?: Promise<Catalog> },
  ) {
    if (parent.place) {
      return parent.place;
    }
    return await this.placeService.findOne(parent.placeId);
  }

  @ResolveField(() => [UserOrder])
  async userOrders(
    @Parent()
    parent: Distribution & { userOrders?: Promise<UserOrder[]>; multiDistribId?: number },
    @CurrentUser() currentUser: UserEntity,
  ) {
    if (!(await this.canSeeOrders(currentUser, parent))) {
      throw new ForbiddenException(
        'You do not have the authorization to see the orders of this distribution',
      );
    }
    if (parent.userOrders) {
      return parent.userOrders;
    }
    return this.ordersService.findUserOrdersByDistributionIds([parent.id]);
  }

  @ResolveField(() => MultiDistrib)
  async multiDistrib(
    @Parent()
    parent: Distribution & {
      multiDistribId?: number;
      multiDistrib?: Promise<MultiDistribEntity>;
    },
  ) {
    if (parent.multiDistrib) {
      return parent.multiDistrib;
    }
    if (parent.multiDistribId) {
      return this.multiDistribsService.finder.one(parent.multiDistribId);
    }
    throw new NotFoundException();
  }

  /**
   * HELPERS
   */
  /** Mêmes droits que les feuilles d'émargement (AttendanceListResolver). */
  private async canSeeOrders(
    currentUser: UserEntity | undefined,
    { catalogId, multiDistribId }: { catalogId: number; multiDistribId?: number },
  ): Promise<boolean> {
    if (!currentUser?.id) return false;

    const catalog = await this.catalogService.findOneById(catalogId);
    if (!catalog) return false;
    if (await this.userGroupsService.canManageCatalog(currentUser, catalog)) return true;

    // La feuille d'un contrat classique couvre toutes ses distributions
    const multiDistribIds =
      catalog.type === 0
        ? (await catalog.distributions).map((distribution) => distribution.multiDistribId)
        : [multiDistribId];
    return this.volunteersService.userIsVolunteerOfMultiDistribs(
      [...new Set(multiDistribIds.filter(Boolean))],
      currentUser.id,
    );
  }
}
