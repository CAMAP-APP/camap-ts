import { BadRequestException, ForbiddenException, forwardRef, Inject, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  formatUserName,
  isCompanyNumberOfWrongLength,
  isSiretRequiredForCountry,
  isValidSiret,
  looksLikeSiren,
  normalizeSiret,
} from 'camap-common';
import { resolve } from 'path';
import {
  Brackets,
  DeepPartial,
  FindManyOptions,
  In,
  MoreThan,
  Not,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { getVendorClaimKey, isSameKey } from '../../common/link-keys';
import { GroupEntity } from '../../groups/entities/group.entity';
import { MailsService } from '../../mails/mails.service';
import { CryptoService } from '../../tools/crypto.service';
import { VariableNames, VariableService } from '../../tools/variable.service';
import { CatalogEntity } from '../entities/catalog.entity';
import { VendorDisabledReason, VendorEntity } from '../entities/vendor.entity';
import fs = require('fs');
import { UsersService } from '../../users/users.service';
import { CatalogsService } from './catalogs.service';
import { UserGroupsService } from '../../groups/services/user-groups.service';
import { UserEntity } from '../../users/models/user.entity';
import { VendorDuplicateField } from '../types/create-vendor-result.type';
import { escapeLike, getSearchedCompanyNumber, getSearchWords } from '../vendor-search.utils';

const VENDOR_SEARCH_LIMIT = 30;

/** SIRET en base sans espaces, points ni tirets (équivalent SQL de normalizeSiret) */
const NORMALIZED_COMPANY_NUMBER_SQL = `REPLACE(REPLACE(REPLACE(REPLACE(v.companyNumber, ' ', ''), '.', ''), '-', ''), '\u00a0', '')`;

interface VendorSearchCriteria {
  search?: string | null;
  profession?: number | null;
  /** Point de référence du tri par proximité */
  near?: { lat: number | null; lng: number | null } | null;
}

/** Contrôle et met en forme les informations communes à la création et à la modification. */
export const checkVendorCompanyNumber = (companyNumber: string, country?: string | null): string => {
  const normalizedCompanyNumber = normalizeSiret(companyNumber);
  if (!isSiretRequiredForCountry(country) || isValidSiret(normalizedCompanyNumber)) {
    return normalizedCompanyNumber;
  }
  throw new BadRequestException(
    looksLikeSiren(normalizedCompanyNumber)
      ? 'Invalid SIRET number: a SIREN (9 digits) was given, add the 5-digit establishment number (NIC)'
      : 'Invalid SIRET number',
  );
};

export const formatVendorLinkUrl = <T extends string | null | undefined>(linkUrl: T): T | string => {
  if (!linkUrl || linkUrl.startsWith('http://') || linkUrl.startsWith('https://')) return linkUrl;
  return `http://${linkUrl}`;
};

/**
 * La fiche d'un producteur désactivé passe en lecture seule, pour son propriétaire comme pour les groupes
 * qui travaillent avec lui (même règle que camap-hx). Le super admin garde la main.
 * Raison IncompleteLegalInfos : la fiche reste modifiable (allowProfileEdit), pour compléter le SIRET.
 * Produits et documents d'un catalogue : seul le propriétaire est bloqué (ownerOnly), le groupe gère ses contrats.
 */
export const assertVendorNotLockedForUser = (
  vendor: VendorEntity,
  user: UserEntity,
  { allowProfileEdit = false, ownerOnly = false }: { allowProfileEdit?: boolean; ownerOnly?: boolean } = {},
): void => {
  if (vendor.raw_disabled === null) return;
  if (user.rights === 1) return;
  const isOwner = vendor.userId === user.id;
  if (ownerOnly && !isOwner) return;
  if (allowProfileEdit && vendor.disabled === VendorDisabledReason.IncompleteLegalInfos) return;
  throw new ForbiddenException(
    isOwner
      ? 'Votre compte producteur est désactivé : vous ne pouvez plus modifier ses informations.'
      : 'Ce producteur est désactivé : sa fiche ne peut plus être modifiée.',
  );
};

/**
 * L'email d'une fiche sans propriétaire permet de la revendiquer :
 * seul un super admin peut le changer (même règle que camap-hx).
 */
export const assertCanEditVendorEmail = (vendor: VendorEntity, user: UserEntity, email: string): void => {
  if (email.trim() === (vendor.email ?? '').trim()) return;
  if (user.isSuperAdmin() || vendor.userId === user.id) return;
  throw new ForbiddenException(
    "Seul un administrateur peut changer l'email d'une fiche producteur : contactez le support.",
  );
};

/**
 * Vendor Service
 */
@Injectable()
export class VendorService {
  static PROFESSIONS: { id: number; name: string }[]; //cache

  constructor(
    @InjectRepository(VendorEntity)
    private readonly vendorsRepo: Repository<VendorEntity>,
    private readonly variableService: VariableService,
    @Inject(forwardRef(() => UsersService))
    private readonly usersService: UsersService,
    @Inject(forwardRef(() => CatalogsService))
    private readonly catalogService: CatalogsService,
    @Inject(forwardRef(() => UserGroupsService))
    private readonly userGroupsService: UserGroupsService,
    private readonly cryptoService: CryptoService,
    private readonly mailsService: MailsService,
    private readonly configService: ConfigService,
  ) {}

  findAll() {
    return this.vendorsRepo.find();
  }

  find(options?: FindManyOptions<VendorEntity>) {
    return this.vendorsRepo.find(options);
  }

  async findByIds(ids: number[]) {
    return this.vendorsRepo.findByIds(ids);
  }

  findNbVendors(afterId: number = -1) {
    return this.vendorsRepo.count({ where: { id: MoreThan(afterId) } });
  }

  findAllNotInIds(vendorIds: number[]) {
    return this.vendorsRepo.find({ where: { id: Not(In(vendorIds)) } });
  }

  getVendor(vendorIdOrEntity: number | VendorEntity) {
    if (typeof vendorIdOrEntity === 'number') {
      return this.findOne(vendorIdOrEntity);
    }
    return vendorIdOrEntity;
  }

  /**
   * get a vendor by id
   */
  async findOne(vendorId: number, lock = false) {
    return this.vendorsRepo.findOne(vendorId, {
      ...(lock ? { lock: { mode: 'pessimistic_write' } } : {}),
    });
  }

  async getVendorFormIdOrEntity(vendorIdOrEntity: number | VendorEntity) {
    return typeof vendorIdOrEntity === 'number'
      ? await this.findOne(vendorIdOrEntity)
      : vendorIdOrEntity;
  }

  /**
   * get vendor groups (vendors catalogs are linked to groups)
   * @param vendor
   */
  async getGroups(vendor: VendorEntity): Promise<Array<GroupEntity>> {
    return this.vendorsRepo
      .createQueryBuilder('v')
      .select('g.*')
      .distinct()
      .innerJoin(CatalogEntity, 'c', 'c.vendorId = v.id')
      .innerJoin(GroupEntity, 'g', 'g.id = c.groupId')
      .where({ id: vendor.id })
      .getRawMany<GroupEntity>();
  }

  async getByEmail(email: string) {
    if(email == null) return [];
    return VendorEntity.find({ where: { email } });
  }

  async getFromCatalogs(
    catalogIds: number[],
  ): Promise<
    Array<
      Pick<
        VendorEntity,
        | 'id'
        | 'name'
        | 'city'
        | 'zipCode'
        | 'desc'
        | 'linkText'
        | 'linkUrl'
        | 'imageId'
      >
    >
  > {
    return this.vendorsRepo
      .createQueryBuilder('v')
      .select(
        'v.id, v.name, v.email, v.city, v.zipCode, v.desc, v.linkText, v.linkUrl, v.imageId',
      )
      .distinct()
      .addFrom(CatalogEntity, 'c')
      .where(
        `v.id = c.vendorId
        AND c.id IN (${catalogIds.length > 0 ? catalogIds : null})`,
      )
      .getRawMany();
  }

  async getFromCompanyNumber(companyNumber: string) {
    return this.vendorsRepo.find({ where: { companyNumber } });
  }

  /**
   * Recherche dans toute la base, pour éviter de créer un producteur déjà référencé.
   * La proximité et la profession inconnue ne font que classer les résultats :
   * une fiche incomplète doit rester trouvable.
   */
  async search({ search, profession, near }: VendorSearchCriteria): Promise<VendorEntity[]> {
    const query = this.vendorsRepo.createQueryBuilder('v').select('v.id', 'id');

    const companyNumber = getSearchedCompanyNumber(search ?? '');
    if (companyNumber) {
      query
        .where(`${NORMALIZED_COMPANY_NUMBER_SQL} LIKE :companyNumber`, {
          companyNumber: `${companyNumber}%`,
        })
        .orderBy('v.name');
      return this.findVendorsInQueryOrder(query);
    }

    // sinon ses groupes de chiffres seraient cherchés dans les codes postaux
    if (isCompanyNumberOfWrongLength(normalizeSiret(search ?? ''))) return [];

    const words = getSearchWords(search ?? '');
    if (words.length === 0 && profession == null) return [];

    if (words.length > 0) this.addWordsCriteria(query, search.trim(), words);
    if (profession != null) this.addProfessionCriteria(query, profession, words.length > 0);

    if (near && near.lat !== null && near.lng !== null) {
      query
        .addSelect('POW(v.lat - :nearLat, 2) + POW((v.lng - :nearLng) * COS(RADIANS(:nearLat)), 2)', 'distance')
        .setParameters({ nearLat: near.lat, nearLng: near.lng })
        .addOrderBy('distance IS NULL')
        .addOrderBy('distance');
    }
    query.addOrderBy('v.name');

    return this.findVendorsInQueryOrder(query);
  }

  private addWordsCriteria(
    query: SelectQueryBuilder<VendorEntity>,
    search: string,
    words: string[],
  ): void {
    const fieldsMatching = (index: number) =>
      `(v.name LIKE :word${index} OR v.peopleName LIKE :word${index} OR v.city LIKE :word${index} OR v.zipCode LIKE :word${index})`;

    words.forEach((word, index) => query.setParameter(`word${index}`, `%${escapeLike(word)}%`));
    query
      .setParameter('phrase', `%${escapeLike(search)}%`)
      .addSelect('v.name LIKE :phrase', 'phraseMatch')
      .addSelect(words.map((_, index) => `COALESCE(${fieldsMatching(index)}, 0)`).join(' + '), 'matchedWords')
      .addSelect(words.map((_, index) => `(v.name LIKE :word${index})`).join(' + '), 'matchedNameWords')
      .where(
        new Brackets((where) => {
          words.forEach((_, index) => where.orWhere(fieldsMatching(index)));
        }),
      )
      .orderBy('phraseMatch', 'DESC')
      .addOrderBy('matchedWords', 'DESC')
      .addOrderBy('matchedNameWords', 'DESC');
  }

  private addProfessionCriteria(
    query: SelectQueryBuilder<VendorEntity>,
    profession: number,
    keepUnknown: boolean,
  ): void {
    query.andWhere(
      new Brackets((where) => {
        where.where('(v.profession = :profession OR v.production2 = :profession OR v.production3 = :profession)', {
          profession,
        });
        if (keepUnknown) {
          where.orWhere('(v.profession IS NULL AND v.production2 IS NULL AND v.production3 IS NULL)');
        }
      }),
    );
  }

  private async findVendorsInQueryOrder(
    query: SelectQueryBuilder<VendorEntity>,
  ): Promise<VendorEntity[]> {
    const rows = await query.limit(VENDOR_SEARCH_LIMIT).getRawMany<{ id: number }>();
    const vendors = new Map((await this.findByIds(rows.map(({ id }) => id))).map((v) => [v.id, v]));
    return rows.map(({ id }) => vendors.get(id)).filter((vendor) => vendor !== undefined);
  }

  /** Fiche existante, même désactivée, avec le même email ou le même SIRET */
  async findDuplicate(
    email: string,
    companyNumber: string,
  ): Promise<{ field: VendorDuplicateField; vendor: VendorEntity } | null> {
    const normalizedCompanyNumber = normalizeSiret(companyNumber);
    if (normalizedCompanyNumber !== '') {
      const vendor = await this.vendorsRepo
        .createQueryBuilder('v')
        .where(`${NORMALIZED_COMPANY_NUMBER_SQL} = :normalizedCompanyNumber`, { normalizedCompanyNumber })
        .orderBy('v.id')
        .getOne();
      if (vendor) return { field: VendorDuplicateField.COMPANY_NUMBER, vendor };
    }

    const vendor = await this.vendorsRepo
      .createQueryBuilder('v')
      .where('LOWER(TRIM(v.email)) = :email', { email: email.trim().toLowerCase() })
      .orderBy('v.id')
      .getOne();
    return vendor ? { field: VendorDuplicateField.EMAIL, vendor } : null;
  }

  /**
   * Deduplicate items by their id
   */
  deduplicate<T extends { id: number }>(items: Array<T>): Array<T> {
    const map = new Map<number, T>();

    items.forEach((i) => map.set(i.id, i));

    return [...map.values()];
  }

  getVendorProfessions(): { id: number; name: string }[] {
    if (VendorService.PROFESSIONS) return VendorService.PROFESSIONS;

    var json = JSON.parse(
      fs.readFileSync(
        resolve(__dirname, '../../../data/vendorProfessions.json'),
        'utf8',
      ),
    );
    VendorService.PROFESSIONS = json.professions;
    return json.professions;
  }

  getLegalStatuses(): { id: number; name: string }[] {
    return JSON.parse(
      fs.readFileSync(
        resolve(__dirname, '../../../data/categoriesJuridiques.json'),
        'utf8',
      ),
    );
  }

  getActivityCodes(): { id: number; name: string }[] {
    return JSON.parse(
      fs.readFileSync(resolve(__dirname, '../../../data/codesNAF.json'), 'utf8'),
    );
  }

  @Transactional()
  async update(vendor: DeepPartial<VendorEntity>) {
    return this.vendorsRepo.save(vendor);
  }

  @Transactional()
  async create(vendor: DeepPartial<VendorEntity>) {
    const tosVersion = await this.variableService.getInt(
      VariableNames.platformTermsOfServiceVersion,
    );
    return this.vendorsRepo.save({
      ...vendor,
      directory: true,
      betaFlags: 0,
      tosVersion,
    });
  }

  @Transactional()
  async ban(vendorId: number, reason: VendorDisabledReason) {
    const vendor = await this.findOne(vendorId, true);
    vendor.disabled = reason;
    return this.update(vendor);
  }

  @Transactional()
  async unban(vendorId: number) {
    const vendor = await this.findOne(vendorId, true);
    vendor.disabled = null;
    return this.update(vendor);
  }

  /** Envoie à l'email de la fiche le lien qui permet à ce compte de la revendiquer. */
  @Transactional()
  async requestClaim(userId: number, vendorId: number): Promise<void> {
    const { user, vendor } = await this.getClaimableVendor(userId, vendorId);
    const claimKey = getVendorClaimKey(this.cryptoService, vendor.id, user.id, vendor.email);
    const theme = await this.variableService.getTheme();
    await this.mailsService.createBufferedJsonMail(
      'vendorClaim.twig',
      {
        userName: formatUserName(user),
        userEmail: user.email,
        vendorName: vendor.name,
        link: `${this.configService.get('CAMAP_HOST')}/vendor/claim/${vendor.id}/${claimKey}`,
      },
      `Confirmez la gestion de votre fiche producteur ${theme.name}`,
      [{ email: vendor.email }],
    );
  }

  @Transactional()
  async claim(userId: number, vendorId: number, claimKey: string): Promise<number> {
    const { user, vendor } = await this.getClaimableVendor(userId, vendorId);
    if (!isSameKey(getVendorClaimKey(this.cryptoService, vendor.id, user.id, vendor.email), claimKey)) {
      throw new UnauthorizedException('invalid claim key');
    }

    // ensure user is in vendor's groups
    const groups = await this.catalogService.getGroupsForActiveCatalogsFromVendor(vendorId);
    await Promise.all(groups.map((group) => this.userGroupsService.getOrCreate(userId, group.id)));

    // if there's already a vendor linked to this user, squash
    const refVendor = await this.vendorsRepo.findOne({ where: { userId } });
    if (!refVendor) {
      await this.update({ id: vendor.id, userId });
      return vendorId;
    }
    await this.catalogService.migrateVendor(vendor, refVendor);
    await this.vendorsRepo.delete({ id: vendor.id });
    return refVendor.id;
  }

  /** Fiche sans propriétaire qui porte un des emails du compte. */
  private async getClaimableVendor(
    userId: number,
    vendorId: number,
  ): Promise<{ user: UserEntity; vendor: VendorEntity }> {
    const [user, vendor] = await Promise.all([
      this.usersService.findOne(userId),
      this.findOne(vendorId),
    ]);
    if (!user) throw new NotFoundException(`Unkown user ${userId}`);
    if (!vendor) throw new NotFoundException(`Unkown vendor ${vendorId}`);
    if (vendor.userId != null) {
      throw new UnauthorizedException(`vendor ${vendor.id} is already claimed`);
    }

    const vendorEmail = vendor.email?.trim().toLowerCase();
    const hasVendorEmail = [user.email, user.email2].some(
      (email) => Boolean(email) && email.trim().toLowerCase() === vendorEmail,
    );
    if (!hasVendorEmail) {
      throw new UnauthorizedException(`user ${user.id} does not have the same email as vendor ${vendor.id}`);
    }
    return { user, vendor };
  }

  @Transactional()
  async consolidateVendors(vendorId: number, userId: number): Promise<boolean> {
    // Get the target vendor
    const targetVendor = await this.findOne(vendorId);
    if (!targetVendor) {
      throw new NotFoundException(`Vendor ${vendorId} not found`);
    }

    // Verify the user has access to this vendor
    if (targetVendor.userId !== userId) {
      throw new UnauthorizedException(`User ${userId} does not have access to vendor ${vendorId}`);
    }

    // Find all other vendors with the same userId
    const otherVendors = await this.vendorsRepo.find({ 
      where: { 
        userId,
        id: Not(vendorId) 
      } 
    });

    if (otherVendors.length === 0) {
      return true; // No other vendors to consolidate
    }
    
    // Migrate catalogs from other vendors to the target vendor
    for (const vendor of otherVendors) {
      await this.catalogService.migrateVendor(vendor, targetVendor);
    }

    // Delete the other vendors
    const otherVendorIds = otherVendors.map(v => v.id);
    await this.vendorsRepo.delete(otherVendorIds);

    return true;
  }
}
