import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { arePaymentsClosed } from 'camap-common';
import { In, Repository, SelectQueryBuilder } from 'typeorm';
import { hasFlag } from '../../common/haxeCompat';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { GroupEntity } from '../../groups/entities/group.entity';
import { UserGroupEntity } from '../../groups/entities/user-group.entity';
import { FilesService } from '../../files/file.service';
import { MembershipsService } from '../../groups/services/memberships.service';
import { ManagedCatalogs, UserRight } from '../../groups/services/user-groups.service';
import { hasAbsencesManagement, parseAbsentDistribIds } from '../../groups/subscription-contract/subscription-contract.builder';
import { DistributionEntity } from '../../shop/entities/distribution.entity';
import { CatalogType } from '../../vendors/catalog.interface';
import { CatalogEntity, CatalogFlags } from '../../vendors/entities/catalog.entity';
import { EndedContracts, MyContract, MyContracts, MyContractsMembership, MyContractsRight } from '../types/my-contracts.type';
import { getOpenAccountsParams, OPEN_ACCOUNTS } from '../utils/open-accounts';
import { toDay } from '../utils/to-day';
import { PaymentsService } from './payments.service';
import { SubscriptionSharesService } from './subscription-shares.service';

const ENDED_CONTRACTS_PAGE_SIZE = 10;

interface ContractRow {
  id: number;
  userId: number;
  splitPayments: number;
  absentDistribIds: string | null;
  startDate: Date;
  endDate: Date;
  catalogId: number;
  catalogName: string;
  catalogType: CatalogType;
  catalogFlags: number;
  catalogEndDate: Date;
  /** tinyint, null pour la clôture automatique */
  paymentsClosed: number | null;
  absencesStartDate: Date | null;
  absencesEndDate: Date | null;
  absentDistribsMaxNb: number;
  distribMinOrdersTotal: number;
  vendorName: string;
  vendorImageId: number | null;
  firstName: string;
  lastName: string;
  firstName2: string | null;
  lastName2: string | null;
}

/** Page « Mes contrats » d'un membre (reprise de History.doDefault de camap-hx) */
@Injectable()
export class MyContractsService {
  constructor(
    @InjectRepository(CsaSubscriptionEntity)
    private readonly subscriptionsRepo: Repository<CsaSubscriptionEntity>,
    @InjectRepository(CatalogEntity)
    private readonly catalogsRepo: Repository<CatalogEntity>,
    @InjectRepository(DistributionEntity)
    private readonly distributionsRepo: Repository<DistributionEntity>,
    private readonly membershipsService: MembershipsService,
    private readonly paymentsService: PaymentsService,
    private readonly subscriptionSharesService: SubscriptionSharesService,
    private readonly filesService: FilesService,
  ) {}

  async getMyContracts(userGroup: UserGroupEntity, managedCatalogs: ManagedCatalogs, now: Date): Promise<MyContracts> {
    const { userId } = userGroup;
    const group = await userGroup.group;
    const [balance, membership, rights, contracts] = await Promise.all([
      this.paymentsService.getUserBalance(userId, group.id),
      this.getMembership(userId, group),
      this.getRights(userGroup, managedCatalogs),
      this.getContracts(userId, group.id, managedCatalogs, now),
    ]);
    return { userId, balance, membership, rights, contracts };
  }

  /** Un droit par ligne, et un par catalogue pour la gestion de certains catalogues, y compris ceux dont le membre est le producteur */
  private async getRights(userGroup: UserGroupEntity, managedCatalogs: ManagedCatalogs): Promise<MyContractsRight[]> {
    const givenRights = (userGroup.rights ?? []).flatMap(({ right, params }) =>
      right === UserRight.catalogAdmin && params
        ? params.map((id) => ({ right, catalogId: Number(id) }))
        : [{ right, catalogId: null }],
    );
    const vendorRights = (managedCatalogs === 'all' ? [] : managedCatalogs)
      .filter((id) => !givenRights.some(({ catalogId }) => catalogId === id))
      .map((catalogId) => ({ right: UserRight.catalogAdmin, catalogId }));
    const rights = [...givenRights, ...vendorRights];
    const catalogIds = rights.flatMap(({ catalogId }) => (catalogId === null ? [] : [catalogId]));
    const catalogs = catalogIds.length ? await this.catalogsRepo.findByIds(catalogIds, { select: ['id', 'name'] }) : [];
    const names = new Map(catalogs.map(({ id, name }) => [id, name]));
    return rights.map((right) => ({ ...right, catalogName: names.get(right.catalogId) ?? null }));
  }

  private async getMembership(userId: number, group: GroupEntity): Promise<MyContractsMembership | null> {
    if (!group.hasMembership) return null;
    return {
      isValid: await this.membershipsService.hasValidMembership(userId, group),
      periodName: this.membershipsService.getPeriodNameFromYear(
        group,
        this.membershipsService.getMembershipYear(group),
      ),
    };
  }

  /** Contrats en cours ou à venir d'un membre : variables, puis classiques, par nom de catalogue */
  async getContracts(
    userId: number,
    groupId: number,
    managedCatalogs: ManagedCatalogs,
    now: Date,
  ): Promise<MyContract[]> {
    const rows = await this.createQuery(userId, groupId)
      .andWhere('subscription.endDate >= :now', { now })
      .orderBy('catalog.type', 'DESC')
      .addOrderBy('catalog.name', 'ASC')
      .addOrderBy('subscription.startDate', 'ASC')
      .getRawMany<ContractRow>();
    return this.toContracts(rows, userId, managedCatalogs, now);
  }

  /**
   * Une page des contrats terminés d'un membre, du plus récent au plus ancien. La première page est 0.
   * Le filtre sur les soldes écarte les contrats dont les comptes sont clos ; le solde n'est pas en base, il calcule ceux de tous les autres.
   */
  async getEndedContracts(
    userId: number,
    groupId: number,
    { page, onlyUnbalanced }: { page: number; onlyUnbalanced: boolean },
    managedCatalogs: ManagedCatalogs,
    now: Date,
  ): Promise<EndedContracts> {
    const pageSize = ENDED_CONTRACTS_PAGE_SIZE;
    const offset = Math.max(page, 0) * pageSize;
    const query = this.createQuery(userId, groupId)
      .andWhere('subscription.endDate < :now', { now })
      .orderBy('subscription.endDate', 'DESC')
      .addOrderBy('subscription.id', 'DESC');

    if (onlyUnbalanced) {
      const rows = await query.andWhere(OPEN_ACCOUNTS, getOpenAccountsParams(now)).getRawMany<ContractRow>();
      const contracts = await this.toContracts(rows, userId, managedCatalogs, now);
      const unbalanced = contracts.filter(({ balance }) => balance !== 0);
      return { total: unbalanced.length, pageSize, contracts: unbalanced.slice(offset, offset + pageSize) };
    }

    const total = await query.getCount();
    const rows = await query.offset(offset).limit(pageSize).getRawMany<ContractRow>();
    return { total, pageSize, contracts: await this.toContracts(rows, userId, managedCatalogs, now) };
  }

  private createQuery(userId: number, groupId: number): SelectQueryBuilder<CsaSubscriptionEntity> {
    return this.subscriptionsRepo
      .createQueryBuilder('subscription')
      .select('subscription.id', 'id')
      .addSelect('subscription.userId', 'userId')
      .addSelect('subscription.splitPayments', 'splitPayments')
      .addSelect('subscription.absentDistribIds', 'absentDistribIds')
      .addSelect('subscription.startDate', 'startDate')
      .addSelect('subscription.endDate', 'endDate')
      .addSelect('catalog.id', 'catalogId')
      .addSelect('catalog.name', 'catalogName')
      .addSelect('catalog.type', 'catalogType')
      .addSelect('catalog.flags', 'catalogFlags')
      .addSelect('catalog.endDate', 'catalogEndDate')
      .addSelect('catalog.paymentsClosed', 'paymentsClosed')
      .addSelect('catalog.absencesStartDate', 'absencesStartDate')
      .addSelect('catalog.absencesEndDate', 'absencesEndDate')
      .addSelect('catalog.absentDistribsMaxNb', 'absentDistribsMaxNb')
      .addSelect('catalog.distribMinOrdersTotal', 'distribMinOrdersTotal')
      .addSelect('vendor.name', 'vendorName')
      .addSelect('vendor.imageId', 'vendorImageId')
      .addSelect('user.firstName', 'firstName')
      .addSelect('user.lastName', 'lastName')
      .addSelect('user2.firstName', 'firstName2')
      .addSelect('user2.lastName', 'lastName2')
      .innerJoin('subscription.catalog', 'catalog')
      .innerJoin('catalog.vendor', 'vendor')
      .innerJoin('subscription.user', 'user')
      .leftJoin('subscription.user2', 'user2')
      .where('catalog.groupId = :groupId', { groupId })
      .andWhere('(subscription.userId = :userId OR subscription.userId2 = :userId)', { userId });
  }

  /** Souscriptions du membre avec une absence à déplacer : comme sur la page de détail, jusqu'à la clôture des commandes */
  private async getMovableAbsences(rows: ContractRow[], userId: number, now: Date): Promise<Set<number>> {
    const absences = rows
      .filter((row) => row.userId === userId && hasAbsencesManagement({ ...row, type: row.catalogType }))
      .map((row) => ({ id: row.id, distribIds: parseAbsentDistribIds(row.absentDistribIds, row.absentDistribsMaxNb) }));
    const ids = absences.flatMap(({ distribIds }) => distribIds);
    if (ids.length === 0) return new Set();

    const distributions = await this.distributionsRepo.find({ id: In(ids) });
    const openIds = new Set(distributions.filter(({ orderEndDate }) => orderEndDate > now).map(({ id }) => id));
    return new Set(absences.filter(({ distribIds }) => distribIds.some((id) => openIds.has(id))).map(({ id }) => id));
  }

  private async toContracts(
    rows: ContractRow[],
    userId: number,
    managedCatalogs: ManagedCatalogs,
    now: Date,
  ): Promise<MyContract[]> {
    const [shares, movableAbsences] = await Promise.all([
      this.subscriptionSharesService.getShares(rows.map(({ id }) => id)),
      this.getMovableAbsences(rows, userId, now),
    ]);
    const getBalance = (row: ContractRow): number => {
      const payerId = row.splitPayments ? userId : row.userId;
      return shares.get(row.id)?.find((share) => share.userId === payerId)?.balance ?? 0;
    };

    return rows.map((row) => ({
      id: row.id,
      catalogId: row.catalogId,
      catalogName: row.catalogName,
      vendorName: row.vendorName,
      vendorImage: row.vendorImageId === null ? null : this.filesService.getUrl(row.vendorImageId),
      isConstantOrders: row.catalogType === CatalogType.TYPE_CONSTORDERS,
      contractPdfEnabled: hasFlag(CatalogFlags.ContractPdfEnabled, row.catalogFlags),
      canManagePayments: managedCatalogs === 'all' || managedCatalogs.includes(row.catalogId),
      startDate: toDay(row.startDate),
      endDate: toDay(row.endDate),
      isHolder: row.userId === userId,
      user: { firstName: row.firstName, lastName: row.lastName },
      user2: row.lastName2 === null ? null : { firstName: row.firstName2 ?? '', lastName: row.lastName2 },
      isSplit: Boolean(row.splitPayments) && row.lastName2 !== null,
      balance: getBalance(row),
      paymentsClosed: arePaymentsClosed(
        { paymentsClosed: row.paymentsClosed === null ? null : Boolean(row.paymentsClosed), endDate: row.catalogEndDate },
        now,
      ),
      canMoveAbsences: movableAbsences.has(row.id),
    }));
  }
}
