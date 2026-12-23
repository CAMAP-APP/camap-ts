import { BadRequestException, forwardRef, Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { StockTracking } from 'camap-common';
import { format, isValid, subYears } from 'date-fns';
import { Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { hasFlag, setFlag, unsetFlag } from '../../common/haxeCompat';
import { UserGroupsService, UserRight } from '../../groups/services/user-groups.service';
import { DistributionEntity } from '../../shop/entities/distribution.entity';
import { MultiDistribEntity } from '../../shop/entities/multi-distrib.entity';
import { UserEntity } from '../../users/models/user.entity';
import { CatalogType } from '../catalog.interface';
import { CatalogEntity, CatalogFlags } from '../entities/catalog.entity';
import { ProductEntity } from '../entities/product.entity';
import { CatalogForm, UpdateCatalogNotice, UpdateCatalogResult } from '../types/catalog-form.type';
import { UpdateCatalogInput } from '../types/update-catalog.input';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const DEFAULT_CLASSIC_ORDER_END_HOURS = 72;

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

/** Formulaire de modification d'un catalogue (repris de CatalogService et ContractAdmin.doEdit de camap-hx) */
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
    @Inject(forwardRef(() => UserGroupsService))
    private readonly userGroupsService: UserGroupsService,
  ) {}

  async getForm(catalog: CatalogEntity): Promise<CatalogForm> {
    const vendor = await catalog.vendor;
    const distributionDays = await this.getDistributionDays(catalog.id);
    const flag = (index: CatalogFlags) => hasFlag(index, catalog.flags);

    return {
      id: catalog.id,
      name: catalog.name,
      type: catalog.type,
      vendorName: vendor.name,
      vendorCity: `${vendor.zipCode} ${vendor.city}`,
      contactId: catalog.userId,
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
      firstDistributionDay: distributionDays[0] ?? null,
      lastDistributionDay: distributionDays[distributionDays.length - 1] ?? null,
      members: await this.getPossibleContacts(catalog),
      multiDistribs: await this.getPossibleFirstDistribs(catalog),
    };
  }

  /** À appeler dans une transaction. */
  async update(catalog: CatalogEntity, input: UpdateCatalogInput): Promise<UpdateCatalogResult> {
    const isVariable = catalog.type === CatalogType.TYPE_VARORDER;
    const notices: UpdateCatalogNotice[] = [];

    await this.checkDates(catalog.id, input);
    await this.checkContact(catalog, input.contactId);
    await this.checkFirstDistrib(catalog, input.firstDistribId ?? null);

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

    const changes: Partial<CatalogEntity> = {
      name: input.name,
      userId: input.contactId,
      startDate: toDbDate(input.startDate, 0, 0, 0),
      endDate: toDbDate(input.endDate, 23, 59, 59),
      firstDistribId: input.firstDistribId ?? null,
      description: input.description || null,
      flags: this.getUpdatedFlags(catalog, input),
      orderEndHoursBeforeDistrib,
      ...variableOptions,
    };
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
    return { catalog: await this.getForm(updatedCatalog), notices };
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
    const contact = await catalog.user;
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
    return multiDistribs.map((md) => ({ id: md.id, day: toDay(md.raw_distribStartDate) }));
  }

  private async checkDates(catalogId: number, { startDate, endDate }: UpdateCatalogInput): Promise<void> {
    if (startDate > endDate) {
      throw new BadRequestException('The start date of the catalog must be before its end date');
    }
    const distributionDays = await this.getDistributionDays(catalogId);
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

  private async checkFirstDistrib(catalog: CatalogEntity, firstDistribId: number | null): Promise<void> {
    if (firstDistribId === null || firstDistribId === catalog.firstDistribId) return;
    const multiDistrib = await this.multiDistribsRepo.findOne(firstDistribId);
    if (multiDistrib?.groupId === catalog.groupId) return;
    throw new BadRequestException('The first distribution must belong to the group');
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
   * Applique un délai modifié aux distributions à venir. Un délai inchangé ou vidé n'y touche pas,
   * pour garder les dates personnalisées.
   */
  private async updateFutureDistributions(
    previous: CatalogEntity,
    { orderStartDaysBeforeDistrib, orderEndHoursBeforeDistrib }: Partial<CatalogEntity>,
  ): Promise<UpdateCatalogNotice[]> {
    const startDays =
      orderStartDaysBeforeDistrib !== previous.orderStartDaysBeforeDistrib ? orderStartDaysBeforeDistrib ?? null : null;
    const endHours =
      orderEndHoursBeforeDistrib !== previous.orderEndHoursBeforeDistrib ? orderEndHoursBeforeDistrib ?? null : null;
    if (startDays === null && endHours === null) return [];

    const now = new Date();
    const distributions = await this.distributionsRepo.find({ where: { catalogId: previous.id } });
    const futureDistributions = distributions.filter((d) => d.date && d.date > now);
    if (futureDistributions.length === 0) return [];

    futureDistributions.forEach((distribution) => {
      const time = distribution.date.getTime();
      if (startDays !== null) distribution.orderStartDate = new Date(time - startDays * DAY_MS);
      if (endHours !== null) distribution.orderEndDate = new Date(time - endHours * HOUR_MS);
    });
    await this.distributionsRepo.save(futureDistributions);

    const notices: UpdateCatalogNotice[] = [];
    if (startDays !== null) notices.push(UpdateCatalogNotice.DISTRIBUTIONS_ORDER_START_UPDATED);
    if (endHours !== null) notices.push(UpdateCatalogNotice.DISTRIBUTIONS_ORDER_END_UPDATED);
    return notices;
  }

  /** Le nouveau responsable gère le catalogue, la messagerie et les membres ; l'ancien ne gère plus le catalogue. */
  private async transferRights({ id, groupId, userId }: CatalogEntity, contactId: number): Promise<void> {
    await this.userGroupsService.giveRights(contactId, groupId, [
      { right: UserRight.catalogAdmin, params: [id.toString()] },
      { right: UserRight.messages, params: null },
      { right: UserRight.members, params: null },
    ]);
    if (userId) await this.userGroupsService.removeCatalogRight(userId, groupId, id);
  }

  private async hasProductWithoutStock(catalogId: number): Promise<boolean> {
    const products = await this.productsRepo.find({ where: { catalogId, active: true } });
    return products.some((p) => p.stockTracking !== StockTracking.Disabled && p.stock === null);
  }
}
