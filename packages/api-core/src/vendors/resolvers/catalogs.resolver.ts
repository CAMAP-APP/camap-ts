import { ForbiddenException, NotFoundException, UseGuards, ValidationPipe } from '@nestjs/common';
import {
  Args,
  Int,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
  Subscription,
} from '@nestjs/graphql';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Loader } from '../../common/decorators/dataloder.decorator';
import { GqlAuthGuard } from '../../common/guards/gql-auth.guard';
import { FilesService } from '../../files/file.service';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { GroupEntity } from '../../groups/entities/group.entity';
import { CsaSubscriptionsService } from '../../groups/services/csa-subscriptions.service';
import { GroupsService } from '../../groups/services/groups.service';
import { UserGroupsService } from '../../groups/services/user-groups.service';
import { Group } from '../../groups/types/group.type';
import { MultiDistribsService } from '../../shop/services/multi-distribs.service';
import { EntityFileService } from '../../tools/entityFile.service';
import { EntityFileEntity } from '../../tools/models/entity-file.entity';
import { EntityFile } from '../../tools/models/entity-file.type';
import { UserEntity } from '../../users/models/user.entity';
import { Contact } from '../../users/types/contact.type';
import { toContact } from '../../users/user.utils';
import { UsersService } from '../../users/users.service';
import { CatalogType } from '../catalog.interface';
import { CatalogEntity } from '../entities/catalog.entity';
import { ProductEntity } from '../entities/product.entity';
import { VendorsLoader } from '../loaders/vendors.loader';
import { CatalogFormService } from '../services/catalog-form.service';
import { CatalogsService } from '../services/catalogs.service';
import { ProductsService } from '../services/products.service';
import { VendorService } from '../services/vendor.service';
import { CatalogForm, UpdateCatalogResult } from '../types/catalog-form.type';
import { CatalogHomeVisibility } from '../types/catalog-home-visibility.type';
import { Catalog } from '../types/catalog.type';
import { Product } from '../types/product.type';
import { CreateCatalogInput } from '../types/create-catalog.input';
import { UpdateCatalogInput } from '../types/update-catalog.input';
import { Vendor } from '../types/vendor.type';
import DataLoader = require('dataloader');
import { VendorEntity } from '../entities/vendor.entity';

@UseGuards(GqlAuthGuard)
@Resolver(() => Catalog)
export class CatalogsResolver {
  constructor(
    private readonly catalogsService: CatalogsService,
    private readonly catalogFormService: CatalogFormService,
    private readonly vendorService: VendorService,
    private readonly multiDistribsService: MultiDistribsService,
    private readonly usersService: UsersService,
    private readonly productsService: ProductsService,
    private readonly groupsService: GroupsService,
    private readonly subscriptionsService: CsaSubscriptionsService,
    private readonly userGroupsService: UserGroupsService,
    private readonly entityFilesService: EntityFileService,
  ) {}

  @Query(() => Catalog)
  async catalog(
    @Args('id', { type: () => Int }) id: number,
    @CurrentUser() currentUser: UserEntity,
  ) {
    const catalog = await this.catalogsService.findOneById(id);
    const canManageCatalog =
      !catalog ||
      (await this.userGroupsService.canManageCatalog(currentUser, catalog));
    if (!canManageCatalog) {
      throw new ForbiddenException(
        'You do not have the authorization to manage this catalog',
      );
    }
    if (!catalog) throw new NotFoundException();

    return catalog;
  }

  /** Explique aux gestionnaires pourquoi un catalogue est visible ou non à l'accueil */
  @Query(() => CatalogHomeVisibility)
  async catalogHomeVisibility(
    @Args('catalogId', { type: () => Int }) catalogId: number,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<CatalogHomeVisibility> {
    const catalog = await this.getManagedCatalog(currentUser, catalogId);
    return this.catalogsService.getHomeVisibility(catalog);
  }

  @Query(() => CatalogForm)
  async catalogForm(
    @Args('catalogId', { type: () => Int }) catalogId: number,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<CatalogForm> {
    const catalog = await this.getManagedCatalog(currentUser, catalogId);
    return this.catalogFormService.getForm(catalog);
  }

  @Transactional()
  @Mutation(() => UpdateCatalogResult)
  async updateCatalog(
    @Args('catalogId', { type: () => Int }) catalogId: number,
    @Args({ name: 'input', type: () => UpdateCatalogInput }, new ValidationPipe({ transform: true, whitelist: true }))
    input: UpdateCatalogInput,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<UpdateCatalogResult> {
    const catalog = await this.getManagedCatalog(currentUser, catalogId);
    return this.catalogFormService.update(catalog, input);
  }

  @Query(() => CatalogForm)
  async newCatalogForm(
    @Args('groupId', { type: () => Int }) groupId: number,
    @Args('vendorId', { type: () => Int }) vendorId: number,
    @Args('type', { type: () => CatalogType }) type: CatalogType,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<CatalogForm> {
    await this.assertCanCreateCatalog(currentUser, groupId);
    return this.catalogFormService.getNewForm(groupId, await this.getVendor(vendorId), type);
  }

  /** Renvoie l'id du catalogue créé. */
  @Transactional()
  @Mutation(() => Int)
  async createCatalog(
    @Args('groupId', { type: () => Int }) groupId: number,
    @Args({ name: 'input', type: () => CreateCatalogInput }, new ValidationPipe({ transform: true, whitelist: true }))
    input: CreateCatalogInput,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<number> {
    await this.assertCanCreateCatalog(currentUser, groupId);
    return this.catalogFormService.create(groupId, await this.getVendor(input.vendorId), input);
  }

  private async assertCanCreateCatalog(currentUser: UserEntity, groupId: number): Promise<void> {
    if (await this.userGroupsService.hasUnrestrictedCatalogAdminRight(currentUser, groupId)) return;
    throw new ForbiddenException('You do not have the authorization to create a catalog in this group');
  }

  private async getVendor(vendorId: number): Promise<VendorEntity> {
    const vendor = await this.vendorService.findOne(vendorId);
    if (!vendor) throw new NotFoundException();
    return vendor;
  }

  private async getManagedCatalog(currentUser: UserEntity, catalogId: number): Promise<CatalogEntity> {
    const catalog = await this.catalogsService.findOneById(catalogId);
    if (!catalog) throw new NotFoundException();
    if (!(await this.userGroupsService.canManageCatalog(currentUser, catalog))) {
      throw new ForbiddenException('You do not have the authorization to manage this catalog');
    }
    return catalog;
  }

  @Query(() => [Catalog])
  async getOrderableCatalogsFromMultiDistrib(
    @Args('multiDistribId', { type: () => Int }) multiDistribId: number,
  ) {
    const multiDistrib = await this.multiDistribsService.finder.one(multiDistribId);
    if (!multiDistrib) throw new NotFoundException();
    const distributions = await multiDistrib.distributions;

    // Check if the vendor is banned
    const allCatalogs = await Promise.all(distributions.map((d) => d.catalog));
    const vendors = await Promise.all(allCatalogs.map((c) => c.vendor));
    const distributionsIds = distributions.map((d) => d.id);

    return allCatalogs.filter((_, index) => {
      const vendor = vendors[index];
      if (vendor.disabled === null) return true;
      return false;
    });
  }

  @Query(() => [Catalog], { name: 'getActiveCatalogs' })
  async getActiveCatalogs(
    @Args({ name: 'groupId', type: () => Int }) groupId: number,
  ) {
    return this.catalogsService.getActiveCatalogsFromActiveVendorsInGroup(groupId);
  }

  @ResolveField(() => Vendor)
  async vendor(
    @Parent() parent: Catalog & { vendorId?: number },
    @Loader(VendorsLoader)
    vendorsLoader: DataLoader<number, Vendor>,
  ) {
    if (parent.vendorId) {
      return vendorsLoader.load(parent.vendorId);
    }
    return null;
  }

  @ResolveField(() => Contact, { nullable: true })
  async user(
    @Parent()
    parent: Omit<Catalog, 'user'> & { user?: Promise<UserEntity | null>; userId?: number },
    @CurrentUser() currentUser: UserEntity | undefined,
  ): Promise<Contact | null> {
    const user = await (parent.user ??
      (parent.userId ? this.usersService.findOne(parent.userId) : null));
    if (!user) return null;

    const canSeeContactDetails =
      Boolean(currentUser?.id) &&
      ((await this.userGroupsService.isGroupMember(currentUser, parent.groupId)) ||
        (await this.canManageCatalog(currentUser, parent.id)));
    return toContact(user, canSeeContactDetails);
  }

  @ResolveField(() => [Product])
  async products(
    @Parent() parent: Catalog & { products?: Promise<ProductEntity[]> },
  ) {
    if (parent.products) {
      return parent.products;
    }
    return this.productsService.findByCatalogId(parent.id);
  }

  @ResolveField(() => Group)
  group(@Parent() parent: Catalog & { group?: Promise<GroupEntity> }) {
    if (parent.group) {
      return parent.group;
    }
    return this.groupsService.findOne(parent.groupId);
  }

  @ResolveField(() => [Subscription])
  async subscriptions(
    @Parent() parent: Catalog & { subscriptions?: Promise<CsaSubscriptionEntity[]> },
    @CurrentUser() currentUser: UserEntity,
  ) {
    if (!(await this.canManageCatalog(currentUser, parent.id))) {
      throw new ForbiddenException(
        'You do not have the authorization to manage this catalog',
      );
    }
    if (parent.subscriptions) {
      return parent.subscriptions;
    }
    return this.subscriptionsService.findByCatalogId(parent.id);
  }

  @ResolveField(() => Int)
  async subscriptionsCount(@Parent() parent: Catalog) {
    const subscriptions = await this.subscriptionsService.findByCatalogId(parent.id);
    return subscriptions.length;
  }

  @ResolveField(() => [EntityFile])
  async documents(
    @Parent() parent: Catalog,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<EntityFileEntity[]> {
    const entityFiles = await this.entityFilesService.getAllByEntity(
      parent.id,
      'catalog',
      'document',
    );
    if (!entityFiles || entityFiles.length === 0) {
      return [];
    }

    let filteredFiles: EntityFileEntity[] = entityFiles.filter((file) => file.data === 'public');

    if (await this.canManageCatalog(currentUser, parent.id))
      filteredFiles = entityFiles;
    else if (currentUser?.id) {
      // Check if user is subscribed to this catalog
      // This matches the logic in Catalog.hx getVisibleDocuments()
      const subscription = await this.subscriptionsService.findByUserIdAndCatalogId(
        currentUser.id,
        parent.id,
      );
      if (subscription != null) {
        filteredFiles = entityFiles;
      } else {
        const isGroupMember = await this.userGroupsService.isGroupMember(
          currentUser,
          parent.groupId,
        );
        if (isGroupMember) {
          filteredFiles = entityFiles.filter((file) => file.data !== 'subscribers');
        }
      }
    }

    return filteredFiles;
  }

  /**
   * HELPERS
   */
  /** Un catalogue peut être atteint par une requête sans utilisateur connecté. */
  private async canManageCatalog(
    currentUser: UserEntity | undefined,
    catalogId: number,
  ): Promise<boolean> {
    if (!currentUser?.id) return false;
    return this.userGroupsService.canManageCatalog(currentUser, catalogId);
  }
}
