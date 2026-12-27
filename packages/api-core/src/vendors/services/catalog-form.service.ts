import { BadRequestException, ForbiddenException, forwardRef, Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { arePaymentsClosed, isPaymentsClosedByDefault, StockTracking } from 'camap-common';
import { addYears, format, isValid, subYears } from 'date-fns';
import { utcToZonedTime } from 'date-fns-tz';
import { DeepPartial, Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { TZ_PARIS } from '../../common/constants';
import { hasFlag, setFlag, unsetFlag } from '../../common/haxeCompat';
import { VolunteerRoleEntity } from '../../groups/entities/volunteer-role.entity';
import { UserGroupsService, UserRight } from '../../groups/services/user-groups.service';
import { PaymentsService } from '../../payments/services/payments.service';
import { DistributionEntity } from '../../shop/entities/distribution.entity';
import { MultiDistribEntity } from '../../shop/entities/multi-distrib.entity';
import { UserEntity } from '../../users/models/user.entity';
import { CatalogType } from '../catalog.interface';
import { CatalogEntity, CatalogFlags } from '../entities/catalog.entity';
import { ProductEntity } from '../entities/product.entity';
import { VendorEntity } from '../entities/vendor.entity';
import { CatalogForm, UpdateCatalogNotice, UpdateCatalogResult } from '../types/catalog-form.type';
import { CreateCatalogInput } from '../types/create-catalog.input';
import { UpdateCatalogInput } from '../types/update-catalog.input';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const DEFAULT_CLASSIC_ORDER_END_HOURS = 72;
const NAME_MAX_LENGTH = 64;

/**
 * Les dates en base sont à l'heure de Paris et lues telles quelles (`raw_...`) :
 * leurs composantes locales donnent directement le bon jour, sans conversion.
 */
const toDay = (dbDate: Date): string => format(dbDate, 'yyyy-MM-dd');

const toDbDate = (day: string, hours: number, minutes: number, seconds: number): Date => {
  const [year, month, dayOfMonth] = day.split('-').map(Number);
  const date = new Date(year, month - 1, dayOfMonth, hours, minutes, seconds);
  // refuse par exemple le 31 février, que Date reporterait en mars
  if (!isValid(date) || toDay(date) !== day) throw new BadRequestException(`Invalid date: ${day}`);
  return date;
};

/** Création et modification d'un catalogue (repris de CatalogService, Contract.doInsert et ContractAdmin.doEdit de camap-hx) */
@Injectable()
export class CatalogFormService {
  constructor(
    @InjectRepository(CatalogEntity)
    private readonly catalogsRepo: Repository<CatalogEntity>,
    @InjectRepository(DistributionEntity)
    private readonly distributionsRepo: Repository<DistributionEntity>,
    @InjectRepository(MultiDistribEntity)
    private readonly multiDistribsRepo: Repository<MultiDistribEntity>,
    @InjectRepository(ProductEntity)
    private readonly productsRepo: Repository<ProductEntity>,
    @InjectRepository(VolunteerRoleEntity)
    private readonly volunteerRolesRepo: Repository<VolunteerRoleEntity>,
    @Inject(forwardRef(() => UserGroupsService))
    private readonly userGroupsService: UserGroupsService,
    @Inject(forwardRef(() => PaymentsService))
    private readonly paymentsService: PaymentsService,
  ) {}

  async getForm(catalog: CatalogEntity): Promise<CatalogForm> {
    return this.toForm(catalog, await catalog.vendor, await this.getDistributionDays(catalog.id));
  }

  /** Formulaire de création, avec les valeurs par défaut */
  async getNewForm(groupId: number, vendor: VendorEntity, type: CatalogType): Promise<CatalogForm> {
    this.checkVendorEnabled(vendor);
    const today = utcToZonedTime(new Date(), TZ_PARIS);
    const typeLabel = type === CatalogType.TYPE_VARORDER ? 'variable' : 'classique';
    const catalog = this.catalogsRepo.create({
      groupId,
      type,
      name: `Contrat AMAP ${typeLabel} - ${vendor.name}`.slice(0, NAME_MAX_LENGTH),
      startDate: today,
      endDate: addYears(today, 1),
      // la commande en ligne s'active une fois les produits et les distributions définis
      flags: setFlag(CatalogFlags.ContractPdfEnabled, 0),
      distribMinOrdersTotal: 0,
      catalogMinOrdersTotal: 0,
    });
    return this.toForm(catalog, vendor, []);
  }

  /** À appeler dans une transaction. Renvoie l'id du catalogue. */
  async create(groupId: number, vendor: VendorEntity, input: CreateCatalogInput): Promise<number> {
    this.checkVendorEnabled(vendor);
    const newCatalog = this.catalogsRepo.create({
      groupId,
      vendorId: vendor.id,
      type: input.type,
      distributorNum: input.distributorNum,
      flags: 0,
      distribMinOrdersTotal: 0,
      catalogMinOrdersTotal: 0,
      absentDistribsMaxNb: 0,
    });
    this.checkDates([], input);
    await this.checkContact(newCatalog, input.contactId);
    await this.checkFirstDistrib(newCatalog, input, []);

    const { changes } = this.getChanges(newCatalog, input);
    const { id } = await this.catalogsRepo.save(this.catalogsRepo.merge(newCatalog, changes as DeepPartial<CatalogEntity>));

    await this.createVolunteerRoles(id, groupId, input);
    // le producteur qui a un compte devient membre du groupe
    if (vendor.userId) await this.userGroupsService.getOrCreate(vendor.userId, groupId);
    await this.giveContactRights(id, groupId, input.contactId);
    return id;
  }

  private async toForm(
    catalog: CatalogEntity,
    vendor: VendorEntity,
    distributionDays: string[],
  ): Promise<CatalogForm> {
    const flag = (index: CatalogFlags) => hasFlag(index, catalog.flags);

    return {
      id: catalog.id ?? null,
      name: catalog.name,
      type: catalog.type,
      vendorName: vendor.name,
      vendorCity: `${vendor.zipCode} ${vendor.city}`,
      contactId: catalog.userId ?? null,
      startDate: toDay(catalog.startDate),
      endDate: toDay(catalog.endDate),
      firstDistribId: catalog.firstDistribId,
      description: catalog.description,
      usersCanOrder: flag(CatalogFlags.UsersCanOrder),
      stockManagement: flag(CatalogFlags.StockManagement),
      displayPricesOnGroupPage: flag(CatalogFlags.DisplayPricesOnGroupPage),
      notifyVendorOnOrderEnd: flag(CatalogFlags.NotifyVendorOnOrderEnd),
      notifyContactOnOrderEnd: flag(CatalogFlags.NotifyContactOnOrderEnd),
      contractPdfEnabled: flag(CatalogFlags.ContractPdfEnabled),
      orderStartDaysBeforeDistrib: catalog.orderStartDaysBeforeDistrib,
      orderEndHoursBeforeDistrib: catalog.orderEndHoursBeforeDistrib,
      distribMinOrdersTotal: catalog.distribMinOrdersTotal,
      catalogMinOrdersTotal: catalog.catalogMinOrdersTotal,
      paymentsClosed: catalog.paymentsClosed ?? null,
      firstDistributionDay: distributionDays[0] ?? null,
      lastDistributionDay: distributionDays[distributionDays.length - 1] ?? null,
      members: await this.getPossibleContacts(catalog),
      multiDistribs: await this.getPossibleFirstDistribs(catalog),
    };
  }

  /** À appeler dans une transaction. */
  async update(catalog: CatalogEntity, input: UpdateCatalogInput): Promise<UpdateCatalogResult> {
    const distributionDays = await this.getDistributionDays(catalog.id);
    this.checkDates(distributionDays, input);
    await this.checkContact(catalog, input.contactId);
    await this.checkFirstDistrib(catalog, input, distributionDays);

    const { changes, notices } = this.getChanges(catalog, input);
    // les relations (lazy) ne sont pas concernées : seules ces colonnes sont écrites
    await this.catalogsRepo.update(catalog.id, changes as QueryDeepPartialEntity<CatalogEntity>);

    notices.push(...(await this.updateFutureDistributions(catalog, changes)));

    if (input.contactId !== catalog.userId) {
      await this.transferRights(catalog, input.contactId);
    }
    if (input.stockManagement && (await this.hasProductWithoutStock(catalog.id))) {
      notices.push(UpdateCatalogNotice.MISSING_PRODUCT_STOCK);
    }

    const updatedCatalog = await this.catalogsRepo.findOneOrFail(catalog.id);
    // un changement de la date de fin peut aussi clore ou rouvrir les comptes
    const now = new Date();
    if (arePaymentsClosed(catalog, now) !== arePaymentsClosed(updatedCatalog, now)) {
      await this.paymentsService.updateGroupBalances(catalog.groupId);
    }
    return { catalog: await this.getForm(updatedCatalog), notices };
  }

  /** Valeurs à enregistrer, communes à la création et à la modification */
  private getChanges(
    catalog: CatalogEntity,
    input: UpdateCatalogInput,
  ): { changes: Partial<CatalogEntity>; notices: UpdateCatalogNotice[] } {
    const isVariable = catalog.type === CatalogType.TYPE_VARORDER;
    const notices: UpdateCatalogNotice[] = [];

    let orderEndHoursBeforeDistrib = input.orderEndHoursBeforeDistrib ?? null;
    if (!isVariable && !orderEndHoursBeforeDistrib) {
      orderEndHoursBeforeDistrib = DEFAULT_CLASSIC_ORDER_END_HOURS;
      notices.push(UpdateCatalogNotice.DEFAULT_ORDER_END_APPLIED);
    }

    const variableOptions: Partial<CatalogEntity> = isVariable
      ? {
          orderStartDaysBeforeDistrib: input.orderStartDaysBeforeDistrib ?? null,
          distribMinOrdersTotal: input.distribMinOrdersTotal ?? 0,
          catalogMinOrdersTotal: input.catalogMinOrdersTotal ?? 0,
          // pas d'absences sans minimum de commande par distribution
          ...(!input.distribMinOrdersTotal && {
            absencesStartDate: null,
            absencesEndDate: null,
            absentDistribsMaxNb: 0,
          }),
        }
      : {};

    const endDate = toDbDate(input.endDate, 23, 59, 59);
    const changes: Partial<CatalogEntity> = {
      name: input.name,
      userId: input.contactId,
      startDate: toDbDate(input.startDate, 0, 0, 0),
      endDate,
      paymentsClosed: this.getPaymentsClosed(catalog, input, endDate),
      firstDistribId: input.firstDistribId ?? null,
      description: input.description || null,
      flags: this.getUpdatedFlags(catalog, input),
      orderEndHoursBeforeDistrib,
      ...variableOptions,
    };
    return { changes, notices };
  }

  /** Un choix égal à la clôture automatique n'est pas gardé : le catalogue se clôt toujours de lui-même après sa fin */
  private getPaymentsClosed(catalog: CatalogEntity, input: UpdateCatalogInput, endDate: Date): boolean | null {
    const paymentsClosed = input.paymentsClosed === undefined ? catalog.paymentsClosed : input.paymentsClosed;
    return paymentsClosed === isPaymentsClosedByDefault(endDate, new Date()) ? null : paymentsClosed ?? null;
  }

  private async getDistributionDays(catalogId: number): Promise<string[]> {
    const distributions = await this.distributionsRepo.find({ where: { catalogId } });
    return distributions
      .filter((d) => d.raw_date)
      .map((d) => toDay(d.raw_date))
      .sort();
  }

  private async getPossibleContacts(catalog: CatalogEntity): Promise<UserEntity[]> {
    const members = await this.userGroupsService.findAllUsersOfGroupId(catalog.groupId, [], true);
    // le responsable actuel reste affiché même s'il a quitté le groupe
    const contact = catalog.userId ? await catalog.user : null;
    if (contact && !members.some((m) => m.id === contact.id)) members.unshift(contact);
    return members;
  }

  private async getPossibleFirstDistribs(catalog: CatalogEntity): Promise<CatalogForm['multiDistribs']> {
    // un an avant : la date de début peut être avancée dans le formulaire
    const from = subYears(catalog.startDate, 1);
    const multiDistribs = await this.multiDistribsRepo
      .createQueryBuilder('md')
      .where('md.groupId = :groupId', { groupId: catalog.groupId })
      .andWhere('(md.distribStartDate >= :from OR md.id = :firstDistribId)', {
        from,
        firstDistribId: catalog.firstDistribId ?? 0,
      })
      .orderBy('md.distribStartDate')
      .getMany();
    const distributions = catalog.id ? await this.distributionsRepo.find({ where: { catalogId: catalog.id } }) : [];

    return multiDistribs.map((md) => {
      const distribution = distributions.find((d) => d.multiDistribId === md.id);
      const orders = distribution ?? md;
      const defaults = this.getDefaultOrderDates(md);
      return {
        id: md.id,
        day: toDay(md.raw_distribStartDate),
        date: md.distribStartDate,
        isParticipating: !!distribution,
        // camap-hx ne renseigne pas l'ouverture d'un contrat classique : MySQL enregistre « 0000-00-00 », lue comme une date invalide
        orderStartDate: isValid(orders.raw_orderStartDate) ? orders.orderStartDate : null,
        orderEndDate: isValid(orders.raw_orderEndDate) ? orders.orderEndDate : null,
        defaultOrderStartDate: defaults.start,
        defaultOrderEndDate: defaults.end,
      };
    });
  }

  private checkDates(distributionDays: string[], { startDate, endDate }: UpdateCatalogInput): void {
    if (startDate > endDate) {
      throw new BadRequestException('The start date of the catalog must be before its end date');
    }
    if (distributionDays.some((day) => day < startDate)) {
      throw new BadRequestException('Some distributions are before the start date of the catalog');
    }
    if (distributionDays.some((day) => day > endDate)) {
      throw new BadRequestException('Some distributions are after the end date of the catalog');
    }
  }

  private async checkContact(catalog: CatalogEntity, contactId: number): Promise<void> {
    if (contactId === catalog.userId) return;
    if (await this.userGroupsService.get(contactId, catalog.groupId)) return;
    throw new BadRequestException('The contact must be a member of the group');
  }

  /**
   * La première distribution est obligatoire dès que le groupe en a une entre les dates du catalogue ;
   * sinon le catalogue peut être créé avant de planifier les distributions.
   */
  private async checkFirstDistrib(
    { groupId }: CatalogEntity,
    { firstDistribId, startDate, endDate }: UpdateCatalogInput,
    distributionDays: string[],
  ): Promise<void> {
    if (!firstDistribId) {
      const count = await this.multiDistribsRepo
        .createQueryBuilder('md')
        .where('md.groupId = :groupId', { groupId })
        .andWhere('md.distribStartDate BETWEEN :start AND :end', {
          start: toDbDate(startDate, 0, 0, 0),
          end: toDbDate(endDate, 23, 59, 59),
        })
        .getCount();
      if (count > 0) throw new BadRequestException('The first distribution is required');
      return;
    }

    const multiDistrib = await this.multiDistribsRepo.findOne(firstDistribId);
    if (multiDistrib?.groupId !== groupId) {
      throw new BadRequestException('The first distribution must belong to the group');
    }
    const day = toDay(multiDistrib.raw_distribStartDate);
    if (day < startDate || day > endDate) {
      throw new BadRequestException('The first distribution must be between the dates of the catalog');
    }
    if (distributionDays.length > 0 && day > distributionDays[0]) {
      throw new BadRequestException('The vendor already takes part in a distribution before the first one');
    }
  }

  /** Les options absentes du formulaire gardent leur valeur. */
  private getUpdatedFlags(catalog: CatalogEntity, input: UpdateCatalogInput): number {
    const options: Array<[CatalogFlags, boolean]> = [
      [CatalogFlags.UsersCanOrder, input.usersCanOrder],
      [CatalogFlags.StockManagement, input.stockManagement],
      [CatalogFlags.DisplayPricesOnGroupPage, input.displayPricesOnGroupPage],
      [CatalogFlags.NotifyContactOnOrderEnd, input.notifyContactOnOrderEnd],
      [CatalogFlags.ContractPdfEnabled, input.contractPdfEnabled],
    ];
    if (catalog.type !== CatalogType.TYPE_VARORDER) {
      options.push([CatalogFlags.NotifyVendorOnOrderEnd, input.notifyVendorOnOrderEnd]);
    }
    return options.reduce(
      (flags, [flag, enabled]) => (enabled ? setFlag(flag, flags) : unsetFlag(flag, flags)),
      catalog.flags,
    );
  }

  /**
   * Applique un délai modifié aux distributions à venir ; un délai vidé leur redonne les dates par défaut
   * de la distribution du groupe. Un délai inchangé n'y touche pas, pour garder les dates personnalisées.
   */
  private async updateFutureDistributions(
    previous: CatalogEntity,
    changes: Partial<CatalogEntity>,
  ): Promise<UpdateCatalogNotice[]> {
    // zéro équivaut à vide, comme à l'inscription à une distribution ; l'ouverture d'un contrat classique est absente
    const startDays = changes.orderStartDaysBeforeDistrib || null;
    const endHours = changes.orderEndHoursBeforeDistrib || null;
    const isStartChanged =
      changes.orderStartDaysBeforeDistrib !== undefined && startDays !== (previous.orderStartDaysBeforeDistrib || null);
    const isEndChanged = endHours !== (previous.orderEndHoursBeforeDistrib || null);
    if (!isStartChanged && !isEndChanged) return [];

    const now = new Date();
    const distributions = await this.distributionsRepo.find({ where: { catalogId: previous.id } });
    const futureDistributions = distributions.filter((d) => d.date && d.date > now);
    if (futureDistributions.length === 0) return [];

    const multiDistribs = await this.multiDistribsRepo.findByIds(futureDistributions.map((d) => d.multiDistribId));
    futureDistributions.forEach((distribution) => {
      const time = distribution.date.getTime();
      const multiDistrib = multiDistribs.find(({ id }) => id === distribution.multiDistribId);
      const defaults = multiDistrib ? this.getDefaultOrderDates(multiDistrib) : { start: null, end: null };
      const start = startDays === null ? defaults.start : new Date(time - startDays * DAY_MS);
      const end = endHours === null ? defaults.end : new Date(time - endHours * HOUR_MS);
      if (isStartChanged && start) distribution.orderStartDate = start;
      if (isEndChanged && end) distribution.orderEndDate = end;
    });
    await this.distributionsRepo.save(futureDistributions);

    const notices: UpdateCatalogNotice[] = [];
    if (isStartChanged) notices.push(UpdateCatalogNotice.DISTRIBUTIONS_ORDER_START_UPDATED);
    if (isEndChanged) notices.push(UpdateCatalogNotice.DISTRIBUTIONS_ORDER_END_UPDATED);
    return notices;
  }

  /** Période de commande prévue par le groupe pour une distribution, tous producteurs confondus */
  private getDefaultOrderDates(multiDistrib: MultiDistribEntity): { start: Date | null; end: Date | null } {
    return {
      start: isValid(multiDistrib.raw_orderStartDate) ? multiDistrib.orderStartDate : null,
      end: isValid(multiDistrib.raw_orderEndDate) ? multiDistrib.orderEndDate : null,
    };
  }

  /** Le responsable gère le catalogue, la messagerie et les membres. */
  private giveContactRights(catalogId: number, groupId: number, contactId: number): Promise<void> {
    return this.userGroupsService.giveRights(contactId, groupId, [
      { right: UserRight.catalogAdmin, params: [catalogId.toString()] },
      { right: UserRight.messages, params: null },
      { right: UserRight.members, params: null },
    ]);
  }

  /** Un rôle de permanence par bénévole nécessaire à chaque distribution */
  private async createVolunteerRoles(
    catalogId: number,
    groupId: number,
    { name, distributorNum }: CreateCatalogInput,
  ): Promise<void> {
    const roles = Array.from({ length: distributorNum }, (_, index) => {
      const suffix = ` ${index + 1}`;
      return this.volunteerRolesRepo.create({
        name: `Permanence ${name}`.slice(0, NAME_MAX_LENGTH - suffix.length) + suffix,
        groupId,
        catalogId,
        enabledByDefault: true,
      });
    });
    await this.volunteerRolesRepo.save(roles);
  }

  private checkVendorEnabled(vendor: VendorEntity): void {
    if (vendor.raw_disabled !== null) throw new ForbiddenException('This vendor is disabled');
  }

  /** Le nouveau responsable reçoit ses droits ; l'ancien ne gère plus le catalogue. */
  private async transferRights({ id, groupId, userId }: CatalogEntity, contactId: number): Promise<void> {
    await this.giveContactRights(id, groupId, contactId);
    if (userId) await this.userGroupsService.removeCatalogRight(userId, groupId, id);
  }

  private async hasProductWithoutStock(catalogId: number): Promise<boolean> {
    const products = await this.productsRepo.find({ where: { catalogId, active: true } });
    return products.some((p) => p.stockTracking !== StockTracking.Disabled && p.stock === null);
  }
}
