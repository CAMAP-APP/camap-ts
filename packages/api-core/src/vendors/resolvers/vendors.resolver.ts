import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import {
  Args,
  Float,
  Int,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { GroupEntity } from 'src/groups/entities/group.entity';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Loader } from '../../common/decorators/dataloder.decorator';
import { GqlAuthGuard } from '../../common/guards/gql-auth.guard';
import { compressImage } from '../../common/image';
import { FilesService } from '../../files/file.service';
import { File } from '../../files/models/file.type';
import { Coordinates, GeocodingResult, PostalAddress } from '../../geocoding/geocoding.interfaces';
import { GeocodingService } from '../../geocoding/geocoding.service';
import { isSameAddress } from '../../geocoding/geocoding.utils';
import { GroupsService } from '../../groups/services/groups.service';
import { UserGroupsService } from '../../groups/services/user-groups.service';
import { DistributionEntity } from '../../shop/entities/distribution.entity';
import { DistributionsService } from '../../shop/services/distributions.service';
import { EntityFileService } from '../../tools/entityFile.service';
import { EntityFileEntity } from '../../tools/models/entity-file.entity';
import { VendorPortraitsLoader } from '../../tools/tools.loader';
import { UserEntity } from '../../users/models/user.entity';
import { VendorDisabledReason, VendorEntity } from '../entities/vendor.entity';
import { CatalogsService } from '../services/catalogs.service';
import {
  assertCanEditVendorEmail,
  assertVendorNotLockedForUser,
  checkVendorCompanyNumber,
  formatVendorLinkUrl,
  VendorService,
} from '../services/vendor.service';
import { Catalog } from '../types/catalog.type';
import { CreateVendorResult, VendorAddressProblem } from '../types/create-vendor-result.type';
import { CreateVendorInput } from '../types/create-vendor.input';
import { VendorSearchResult } from '../types/vendor-search-result.type';
import { Vendor, VendorDistributions } from '../types/vendor.type';
import { VendorImage } from '../types/vendorImages.type';
import { VendorProfession } from '../types/vendorProfession.type';
import DataLoader = require('dataloader');

@Resolver(() => Vendor)
export class VendorsResolver {
  constructor(
    private readonly filesService: FilesService,
    private readonly catalogsService: CatalogsService,
    private readonly vendorsService: VendorService,
    private readonly entityFilesService: EntityFileService,
    private readonly distributionsService: DistributionsService,
    private readonly userGroupsService: UserGroupsService,
    private readonly groupsService: GroupsService,
    private readonly geocodingService: GeocodingService,
  ) { }

  /** QUERIES */
  @UseGuards(GqlAuthGuard)
  @Query(() => Vendor)
  async vendor(
    @Args({ name: 'id', type: () => Int }) vendorId: number
  ) {
    const vendor = await this.vendorsService.findOne(vendorId);
    if (!vendor) {
      throw new NotFoundException();
    }
    return vendor;
  }

  @UseGuards(GqlAuthGuard)
  @Query(() => [Vendor])
  async getActiveVendorsFromGroup(
    @Args({ name: 'groupId', type: () => Int }) groupId: number,
    @CurrentUser() currentUser: UserEntity,
  ) {
    // liste de destinataires de la messagerie
    if (!(await this.userGroupsService.canManageMessages(currentUser, groupId))) {
      throw new ForbiddenException('You do not have the authorization to manage the messages of this group');
    }
    const activeCatalogs =
      await this.catalogsService.getActiveCatalogsFromActiveVendorsInGroup(groupId);
    return this.vendorsService.getFromCatalogs(activeCatalogs.map((c) => c.id));
  }

  @UseGuards(GqlAuthGuard)
  @Query(() => [Vendor])
  async getClaimableVendors(
    @CurrentUser() currentUser: UserEntity,
  ) {
    return (await Promise.all([
      this.vendorsService.getByEmail(currentUser.email),
      this.vendorsService.getByEmail(currentUser.email2),
    ])).flat().filter(v => v.userId == null);
  }

  @UseGuards(GqlAuthGuard)
  @Query(() => [Vendor])
  async getVendorsByUserId(
    @Args({ name: 'userId', type: () => Int }) userId: number,
    @CurrentUser() currentUser: UserEntity,
  ) {
    // Only allow users to query their own vendors
    if (currentUser.id !== userId) {
      throw new UnauthorizedException();
    }
    return this.vendorsService.find({ where: { userId } });
  }

  @UseGuards(GqlAuthGuard)
  @Query(() => Vendor)
  async getDefaultVendorByUserId(
    @Args({ name: 'userId', type: () => Int }) userId: number,
    @CurrentUser() currentUser: UserEntity,
  ) {
    // Only allow users to query their own vendors
    if (currentUser.id !== userId) {
      throw new UnauthorizedException();
    }
    return (await this.vendorsService.find({ where: { userId }, take: 1 })).shift();
  }

  @UseGuards(GqlAuthGuard)
  @Query(() => Boolean)
  async hasVendorsByUserId(
    @Args({ name: 'userId', type: () => Int }) userId: number,
    @CurrentUser() currentUser: UserEntity,
  ) {
    // Only allow users to query their own vendors
    if (currentUser.id !== userId) {
      throw new UnauthorizedException();
    }
    const count = await this.vendorsService.find({ where: { userId }, take: 1 });
    return count.length > 0;
  }

  @Query(() => [Vendor])
  async getVendorsFromCompanyNumber(
    @Args({ name: 'companyNumber' }) companyNumber: string,
  ) {
    return this.vendorsService.getFromCompanyNumber(companyNumber);
  }

  /**
   * Recherche un producteur dans toute la base, avant de créer un catalogue
   * @param search nom, exploitant, ville, code postal, SIREN ou SIRET
   */
  @UseGuards(GqlAuthGuard)
  @Query(() => [VendorSearchResult])
  async searchVendors(
    @CurrentUser() currentUser: UserEntity,
    @Args({ name: 'groupId', type: () => Int }) groupId: number,
    @Args({ name: 'search', type: () => String, nullable: true }) search?: string | null,
    @Args({ name: 'profession', type: () => Int, nullable: true }) profession?: number | null,
  ): Promise<VendorSearchResult[]> {
    await this.checkCanCreateCatalogs(currentUser, groupId);
    const near = await this.groupsService.getMainPlace(groupId);
    const vendors = await this.vendorsService.search({ search, profession, near });
    return vendors.map((vendor) => this.toSearchResult(vendor));
  }

  @Query(() => [VendorProfession])
  async getVendorProfessions() {
    return this.vendorsService.getVendorProfessions();
  }

  /**
   * MUTATIONS
   */
  /** Envoie le lien de revendication à l'email de la fiche : l'email d'un compte n'est jamais vérifié. */
  @UseGuards(GqlAuthGuard)
  @Transactional()
  @Mutation(() => Boolean)
  async requestVendorClaim(
    @Args({ name: 'vendorId', type: () => Int }) vendorId: number,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<boolean> {
    await this.vendorsService.requestClaim(currentUser.id, vendorId);
    return true;
  }

  @UseGuards(GqlAuthGuard)
  @Transactional()
  @Mutation(() => Int)
  async claimVendor(
    @Args({ name: 'vendorId', type: () => Int }) vendorId: number,
    @Args({ name: 'claimKey', type: () => String }) claimKey: string,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<number> {
    return this.vendorsService.claim(currentUser.id, vendorId, claimKey);
  }

  @UseGuards(GqlAuthGuard)
  @Transactional()
  @Mutation(() => Boolean)
  async consolidateVendors(
    @Args({ name: 'vendorId', type: () => Int }) vendorId: number,
    @CurrentUser() currentUser: UserEntity,
  ) {
    return this.vendorsService.consolidateVendors(vendorId, currentUser.id);
  }

  /**
   * Crée un producteur, sauf si une fiche existe déjà avec le même email ou le même SIRET :
   * cette fiche est alors renvoyée pour être utilisée à la place.
   * Hors transaction : la recherche de l'adresse peut durer quelques secondes.
   */
  @UseGuards(GqlAuthGuard)
  @Mutation(() => CreateVendorResult)
  async createVendor(
    @CurrentUser() currentUser: UserEntity,
    @Args({ name: 'groupId', type: () => Int }) groupId: number,
    @Args({ name: 'input', type: () => CreateVendorInput }, new ValidationPipe({ transform: true, whitelist: true }))
    input: CreateVendorInput,
  ): Promise<CreateVendorResult> {
    await this.checkCanCreateCatalogs(currentUser, groupId);
    const companyNumber = checkVendorCompanyNumber(input.companyNumber, input.country);

    const duplicate = await this.vendorsService.findDuplicate(input.email, companyNumber);
    if (duplicate) {
      return {
        vendorId: null,
        duplicate: { field: duplicate.field, vendor: this.toSearchResult(duplicate.vendor) },
        addressProblem: null,
      };
    }

    // un point placé sur la carte l'emporte sur l'adresse
    const { lat, lng } = input;
    const location: GeocodingResult =
      typeof lat === 'number' && typeof lng === 'number'
        ? { status: 'found', lat, lng }
        : await this.geocodingService.geocodeOrTown(input);
    if (!('lat' in location)) {
      return {
        vendorId: null,
        duplicate: null,
        addressProblem:
          location.status === 'notFound'
            ? VendorAddressProblem.NOT_FOUND
            : VendorAddressProblem.UNAVAILABLE,
      };
    }

    const vendor = await this.vendorsService.create({
      ...input,
      companyNumber,
      linkUrl: formatVendorLinkUrl(input.linkUrl),
      cdate: new Date(),
      lat: location.lat,
      lng: location.lng,
    });
    return { vendorId: vendor.id, duplicate: null, addressProblem: null };
  }

  /** Hors transaction : la recherche de l'adresse peut durer quelques secondes. */
  @UseGuards(GqlAuthGuard)
  @Mutation(() => Vendor)
  async updateVendor(
    @CurrentUser() currentUser: UserEntity,
    @Args({ name: 'vendorId', type: () => Int })
    vendorId: number,
    @Args({ name: 'name', type: () => String })
    name: string,
    @Args({ name: 'email', type: () => String })
    email: string,
    @Args({ name: 'city', type: () => String })
    city: string,
    @Args({ name: 'zipCode', type: () => String })
    zipCode: string,
    @Args({ name: 'companyNumber', type: () => String })
    companyNumber: string,
    @Args({ name: 'address1', type: () => String, nullable: true })
    address1?: string,
    @Args({ name: 'address2', type: () => String, nullable: true })
    address2?: string,
    @Args({ name: 'phone', type: () => String, nullable: true })
    phone?: string,
    @Args({ name: 'showPhone', type: () => Boolean, defaultValue: true })
    showPhone?: boolean,
    @Args({ name: 'showEmail', type: () => Boolean, defaultValue: true })
    showEmail?: boolean,
    @Args({ name: 'linkText', type: () => String, nullable: true })
    linkText?: string,
    @Args({ name: 'desc', type: () => String, nullable: true })
    desc?: string,
    @Args({ name: 'linkUrl', type: () => String, nullable: true })
    linkUrl?: string,
    @Args({ name: 'country', type: () => String, nullable: true })
    country?: string,
    @Args({ name: 'longDesc', type: () => String, nullable: true })
    longDesc?: string,
    @Args({ name: 'profession', type: () => Int, nullable: true })
    profession?: number,
    @Args({ name: 'production2', type: () => Int, nullable: true })
    production2?: number,
    @Args({ name: 'production3', type: () => Int, nullable: true })
    production3?: number,
    @Args({ name: 'peopleName', type: () => String, nullable: true })
    peopleName?: string,
    @Args({ name: 'lat', type: () => Float, nullable: true })
    lat?: number,
    @Args({ name: 'lng', type: () => Float, nullable: true })
    lng?: number,
  ) {
    const vendor = await this.vendorsService.findOne(vendorId);
    if (!vendor) throw new NotFoundException();

    // Check if user can manage this vendor (either owns it or can manage its catalogs)
    if (vendor.userId !== currentUser.id && !(await this.userIsAllowedToManageCatalogOfVendor(currentUser, vendor))) {
      throw new ForbiddenException(`Current user cannot update vendor ${vendorId}.`);
    }
    assertVendorNotLockedForUser(vendor, currentUser, { allowProfileEdit: true });
    assertCanEditVendorEmail(vendor, currentUser, email);

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new Error('Invalid email format');
    }

    // Validate SIRET (French vendors only)
    const normalizedCompanyNumber = checkVendorCompanyNumber(companyNumber, country);

    // Validate description length
    if (desc && desc.length > 1000) {
      throw new Error('Description must be less than 1000 characters');
    }

    const coordinates = await this.locateUpdatedVendor(vendor, {
      // un champ absent n'est pas modifié
      address1: address1 === undefined ? vendor.address1 : address1,
      address2: address2 === undefined ? vendor.address2 : address2,
      zipCode,
      city,
      country: country === undefined ? vendor.country : country,
      lat,
      lng,
    });

    return this.vendorsService.update({
      id: vendor.id,
      name,
      email,
      showEmail,
      city,
      address1,
      address2,
      zipCode,
      phone,
      showPhone,
      linkText,
      desc,
      linkUrl: formatVendorLinkUrl(linkUrl),
      country,
      longDesc,
      companyNumber: normalizedCompanyNumber,
      profession,
      production2,
      production3,
      peopleName,
      ...coordinates,
    });
  }

  @UseGuards(GqlAuthGuard)
  @Transactional()
  @Mutation(() => Vendor)
  async setVendorImage(
    @Args({ name: 'vendorId', type: () => Int })
    vendorId: number,
    @Args({ name: 'base64EncodedImage' })
    base64EncodedImage: string,
    @Args({ name: 'mimeType' })
    mimeType: string,
    @Args({ name: 'fileName' })
    fileName: string,
    @Args({ name: 'maxWidth', type: () => Int })
    maxWidth: number,
    @CurrentUser() currentUser: UserEntity,
  ) {
    const vendor = await this.vendorsService.findOne(vendorId, true);
    if (!vendor) throw new NotFoundException();

    if (!(await this.userIsAllowedToManageCatalogOfVendor(currentUser, vendor))) {
      throw new ForbiddenException(`Current user cannot update vendor ${vendorId}.`);
    }
    assertVendorNotLockedForUser(vendor, currentUser, { allowProfileEdit: true });

    const imageData = base64EncodedImage.substring(
      `data:${mimeType};base64,`.length,
    );
    const compressedImage = await compressImage(
      Buffer.from(imageData, 'base64'),
      mimeType,
      maxWidth,
    );

    const newImage = await this.filesService.createFromBytes(
      compressedImage,
      fileName,
    );

    if (vendor.imageId) {
      await this.filesService.delete(vendor.imageId);
    }

    return this.vendorsService.update({
      id: vendor.id,
      imageId: newImage.id,
    });
  }

  @UseGuards(GqlAuthGuard)
  @Transactional()
  @Mutation(() => VendorImage)
  async createVendorImage(
    @Args({ name: 'vendorId', type: () => Int })
    vendorId: number,
    @Args({ name: 'base64EncodedImage' })
    base64EncodedImage: string,
    @Args({ name: 'mimeType' })
    mimeType: string,
    @Args({ name: 'fileName' })
    fileName: string,
    @Args({ name: 'maxWidth', type: () => Int })
    maxWidth: number,
    @CurrentUser() currentUser: UserEntity,
  ) {
    const vendor = await this.vendorsService.findOne(vendorId, true);
    if (!vendor) throw new NotFoundException();

    if (!(await this.userIsAllowedToManageCatalogOfVendor(currentUser, vendor))) {
      throw new ForbiddenException(`Current user cannot update vendor ${vendorId}.`);
    }
    assertVendorNotLockedForUser(vendor, currentUser);

    const imageData = base64EncodedImage.substring(
      `data:${mimeType};base64,`.length,
    );
    const compressedImage = await compressImage(
      Buffer.from(imageData, 'base64'),
      mimeType,
      maxWidth,
    );

    const newImage = await this.filesService.createFromBytes(
      compressedImage,
      fileName,
    );

    const ef = await this.entityFilesService.updateOrCreate({
      entityType: 'vendor',
      entityId: vendorId,
      documentType: "media",
      data: "public",
      file: newImage
    });

    return {
      id: ef.id,
      name: newImage.name,
      url: this.filesService.getUrl(newImage.id)
    };
  }

  /**
   * RESOLVE FIELDS
   */
  @ResolveField(() => String, { nullable: true })
  image(@Parent() parent: Vendor): string {
    if (!parent.imageId) return null;
    return this.filesService.getUrl(parent.imageId);
  }

  @ResolveField(() => File, { nullable: true })
  async imageFile(@Parent() parent: Vendor): Promise<File | null> {
    if (!parent.imageId) return null;
    return this.filesService.findOneAndConvertToFile(parent.imageId);
  }

  @ResolveField(() => String)
  async portrait(
    @Parent() parent: Vendor,
    @Loader(VendorPortraitsLoader)
    vendorPortraitsLoader: DataLoader<
      Vendor,
      Pick<EntityFileEntity, 'fileId' | 'entityId'>
    >,
  ): Promise<string> {
    const portrait = await vendorPortraitsLoader.load(parent);
    if (!portrait) return '';
    return this.filesService.getUrl(portrait.fileId);
  }

  @ResolveField(() => [VendorImage])
  async media(@Parent() parent: Vendor): Promise<VendorImage[]> {
    return (await this.entityFilesService.findVendorImages(parent.id))
      .map(ef => ({
        id: ef.id,
        name: ef.file.name,
        url: this.filesService.getUrl(ef.file.id)
      }));
  }

  @ResolveField(() => Int, { nullable: true })
  async profession(@Parent() parent: VendorEntity): Promise<number | null> {
    return parent.profession
  }

  @ResolveField(() => VendorDisabledReason)
  disabled(@Parent() parent: VendorEntity) {
    return parent.raw_disabled;
  }

  @ResolveField(() => [Catalog])
  async activeCatalogs(@Parent() parent: VendorEntity) {
    return this.catalogsService.findByVendor(parent.id, true);
  }

  @ResolveField(() => [Catalog])
  async allCatalogs(@Parent() parent: VendorEntity) {
    return this.catalogsService.findByVendor(parent.id, false);
  }

  @ResolveField(() => [EntityFileEntity])
  async documents(@Parent() parent: VendorEntity): Promise<EntityFileEntity[]> {
    const entityFiles = await this.entityFilesService.getAllByEntity(
      parent.id,
      'vendor',
      'document'
    );
    if (!entityFiles || entityFiles.length === 0) {
      return [];
    }
    return entityFiles;
  }

  @ResolveField(() => String)
  async phone(
    @Parent() parent: VendorEntity,
    @CurrentUser() currentUser: UserEntity
  ): Promise<string | null> {
    if (parent.showPhone) return parent.phone;
    return (await this.canSeeVendorContact(currentUser, parent)) ? parent.phone : null;
  }

  @ResolveField(() => String)
  async email(
    @Parent() parent: VendorEntity,
    @CurrentUser() currentUser: UserEntity
  ): Promise<string | null> {
    if (parent.showEmail || this.hasEmailOfVendor(currentUser, parent)) return parent.email;
    return (await this.canSeeVendorContact(currentUser, parent)) ? parent.email : '';
  }

  @ResolveField(() => [VendorDistributions])
  async nextDistributions(
    @Parent() parent: VendorEntity
  ) {
    let catalogs = await this.catalogsService.findByVendor(parent.id, true);
    // Filter ended catalogs
    const distribs = await this.distributionsService.findNextDistributionsOfCatalogs(
      catalogs.map((c) => c.id)
    );

    const nextDistributionsByGroupId = new Map<number, {
      distributions: DistributionEntity[]
      group: GroupEntity
    }>();
    (await Promise.all(distribs.map(async (distribution) => {
      const catalog = await distribution.catalog;
      const group = await catalog.group;
      return {
        distribution,
        group
      };
    }))).map(({ distribution, group }) => {
      const dists = nextDistributionsByGroupId.get(group.id);
      if (!dists) {
        nextDistributionsByGroupId.set(group.id, { distributions: [distribution], group });
      } else {
        dists.distributions.push(distribution);
      }
    });

    const nextDistributions = Array.from(nextDistributionsByGroupId.entries())
      .map(([, { distributions, group }]) => ({
        group,
        distributions: distributions
          .sort((d1, d2) => d1.date.getTime() - d2.date.getTime())
          .slice(0,4)
      }));

    return nextDistributions;
  }

  @ResolveField(() => [VendorDistributions])
  async allDistributions(
    @Parent() parent: VendorEntity,
    @Args('fromDate', { type: () => Date, nullable: true }) fromDate?: Date,
  ) {
    const catalogs = await this.catalogsService.findByVendor(parent.id, false);
    const distribs = await this.distributionsService.findAllDistributionsOfCatalogs(
      catalogs.map((c) => c.id),
      fromDate,
    );

    const distributionsByGroupId = new Map<number, {
      distributions: DistributionEntity[]
      group: GroupEntity
    }>();
    (await Promise.all(distribs.map(async (distribution) => {
      const catalog = await distribution.catalog;
      const group = await catalog.group;
      return { distribution, group };
    }))).forEach(({ distribution, group }) => {
      const dists = distributionsByGroupId.get(group.id);
      if (!dists) {
        distributionsByGroupId.set(group.id, { distributions: [distribution], group });
      } else {
        dists.distributions.push(distribution);
      }
    });

    return Array.from(distributionsByGroupId.values()).map(({ distributions, group }) => ({
      group,
      distributions: distributions.sort((d1, d2) => d1.date.getTime() - d2.date.getTime()),
    }));
  }

  /**
   * HELPERS
   */
  /** Chercher ou créer un producteur est la première étape de la création d'un catalogue. */
  private async checkCanCreateCatalogs(currentUser: UserEntity, groupId: number): Promise<void> {
    if (await this.userGroupsService.hasUnrestrictedCatalogAdminRight(currentUser, groupId)) return;
    throw new ForbiddenException('You do not have the authorization to manage all the catalogs of this group');
  }

  private toSearchResult({ id, name, city, zipCode, imageId, disabled }: VendorEntity): VendorSearchResult {
    return {
      id,
      name,
      city,
      zipCode,
      image: imageId ? this.filesService.getUrl(imageId) : null,
      disabled,
    };
  }

  private async userIsAllowedToManageCatalogOfVendor(
    currentUser: UserEntity,
    vendor: VendorEntity,
  ) {
    if(vendor.userId !== null)
      return vendor.userId === currentUser.id;

    if(currentUser.rights === 1) return true;

    // Un catalogue à venir ou terminé suffit (même règle que db.User.canManageVendor de camap-hx)
    const catalogs = await this.catalogsService.findByVendor(vendor.id, false);
    const hasRights = await Promise.all(
      catalogs.map((c) => this.userGroupsService.canManageCatalog(currentUser, c)),
    );

    if (!hasRights.includes(true)) return false;

    return true;
  }

  private hasEmailOfVendor(currentUser: UserEntity | undefined, vendor: VendorEntity): boolean {
    const vendorEmail = vendor.email?.toLowerCase();
    return [currentUser?.email, currentUser?.email2].some(
      (email) => Boolean(email) && email.toLowerCase() === vendorEmail,
    );
  }

  /**
   * Coordonnées que le producteur n'affiche pas publiquement : visibles par lui-même (fiche
   * revendiquée) et par les gestionnaires d'un de ses catalogues, même terminé.
   * Avoir l'email de la fiche ne suffit pas : l'email d'un compte n'est pas vérifié.
   */
  private async canSeeVendorContact(
    currentUser: UserEntity | undefined,
    vendor: VendorEntity,
  ): Promise<boolean> {
    if (!currentUser?.id) return false;
    if (currentUser.isSuperAdmin() || vendor.userId === currentUser.id) return true;

    const catalogs = await this.catalogsService.findByVendor(vendor.id, false);
    const rights = await Promise.all(
      catalogs.map((catalog) => this.userGroupsService.canManageCatalog(currentUser, catalog)),
    );
    return rights.includes(true);
  }

  /**
   * Nouvelles coordonnées de la fiche, ou rien si elles ne changent pas.
   * Un point changé à la main l'emporte sur l'adresse.
   */
  private async locateUpdatedVendor(
    vendor: VendorEntity,
    { lat, lng, ...address }: PostalAddress & Partial<Coordinates>,
  ): Promise<Coordinates | null> {
    const isPlaced = typeof lat === 'number' && typeof lng === 'number';
    if (isPlaced && (lat !== vendor.lat || lng !== vendor.lng)) {
      if (Math.abs(lat) > 90 || Math.abs(lng) > 180) {
        throw new BadRequestException('vendorCoordinatesInvalid');
      }
      return { lat, lng };
    }

    const isMoved = !isSameAddress(vendor, address);
    const isErased = lat === null && lng === null;
    if (!isMoved && !isErased && vendor.lat !== null && vendor.lng !== null) return null;

    const location = await this.geocodingService.geocodeOrTown(address);
    if ('lat' in location) return { lat: location.lat, lng: location.lng };
    // sans changement d'adresse, la recherche ne fait que compléter la fiche
    if (!isMoved) return null;
    throw new BadRequestException(
      location.status === 'notFound' ? 'vendorAddressNotFound' : 'vendorAddressUnavailable',
    );
  }
}
