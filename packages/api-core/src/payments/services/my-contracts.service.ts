import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { subDays } from 'date-fns';
import { Repository } from 'typeorm';
import { hasFlag } from '../../common/haxeCompat';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { GroupEntity } from '../../groups/entities/group.entity';
import { FilesService } from '../../files/file.service';
import { MembershipsService } from '../../groups/services/memberships.service';
import { CatalogType } from '../../vendors/catalog.interface';
import { CatalogFlags } from '../../vendors/entities/catalog.entity';
import { MyContract, MyContracts, MyContractsMembership } from '../types/my-contracts.type';
import { toDay } from '../utils/to-day';
import { PaymentsService } from './payments.service';
import { SubscriptionSharesService } from './subscription-shares.service';

/** Les contrats restent sur la page 30 jours après la fin de leur catalogue, comme dans camap-hx */
const ENDED_CATALOGS_DAYS = 30;

interface ContractRow {
  id: number;
  userId: number;
  splitPayments: number;
  startDate: Date;
  endDate: Date;
  catalogId: number;
  catalogName: string;
  catalogType: CatalogType;
  catalogFlags: number;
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
    private readonly membershipsService: MembershipsService,
    private readonly paymentsService: PaymentsService,
    private readonly subscriptionSharesService: SubscriptionSharesService,
    private readonly filesService: FilesService,
  ) {}

  async getMyContracts(userId: number, group: GroupEntity, now: Date): Promise<MyContracts> {
    const [balance, membership, contracts] = await Promise.all([
      this.paymentsService.getUserBalance(userId, group.id),
      this.getMembership(userId, group),
      this.getContracts(userId, group.id, now),
    ]);
    return { userId, balance, membership, contracts };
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

  /** Contrats d'un membre : variables, puis classiques, par nom de catalogue */
  async getContracts(userId: number, groupId: number, now: Date): Promise<MyContract[]> {
    const rows = await this.subscriptionsRepo
      .createQueryBuilder('subscription')
      .select('subscription.id', 'id')
      .addSelect('subscription.userId', 'userId')
      .addSelect('subscription.splitPayments', 'splitPayments')
      .addSelect('subscription.startDate', 'startDate')
      .addSelect('subscription.endDate', 'endDate')
      .addSelect('catalog.id', 'catalogId')
      .addSelect('catalog.name', 'catalogName')
      .addSelect('catalog.type', 'catalogType')
      .addSelect('catalog.flags', 'catalogFlags')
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
      .where('catalog.groupId = :groupId AND catalog.endDate > :minEndDate', {
        groupId,
        minEndDate: subDays(now, ENDED_CATALOGS_DAYS),
      })
      .andWhere('(subscription.userId = :userId OR subscription.userId2 = :userId)', { userId })
      .orderBy('catalog.type', 'DESC')
      .addOrderBy('catalog.name', 'ASC')
      .addOrderBy('subscription.startDate', 'ASC')
      .getRawMany<ContractRow>();
    const shares = await this.subscriptionSharesService.getShares(rows.map(({ id }) => id));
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
      startDate: toDay(row.startDate),
      endDate: toDay(row.endDate),
      isEnded: row.endDate < now,
      isHolder: row.userId === userId,
      user: { firstName: row.firstName, lastName: row.lastName },
      user2: row.lastName2 === null ? null : { firstName: row.firstName2 ?? '', lastName: row.lastName2 },
      isSplit: Boolean(row.splitPayments) && row.lastName2 !== null,
      balance: getBalance(row),
    }));
  }
}
