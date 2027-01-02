import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { computeUserOrdersAmount, formatUserName } from 'camap-common';
import { In, LessThanOrEqual, MoreThanOrEqual, Repository } from 'typeorm';
import { hasFlag } from '../../common/haxeCompat';
import { OperationEntity, PaymentOperationTypeData } from '../../payments/entities/operation.entity';
import { OperationType } from '../../payments/OperationType';
import { SubscriptionSharesService } from '../../payments/services/subscription-shares.service';
import { DistributionEntity } from '../../shop/entities/distribution.entity';
import { FileEntity } from '../../tools/models/file.entity';
import { UserEntity } from '../../users/models/user.entity';
import { CatalogFlags } from '../../vendors/entities/catalog.entity';
import { ProductEntity } from '../../vendors/entities/product.entity';
import { CsaSubscriptionEntity } from '../entities/csa-subscription.entity';
import { CsaSubscriptionsService } from '../services/csa-subscriptions.service';
import { UserGroupsService } from '../services/user-groups.service';
import {
  buildSubscriptionContractData,
  ContractDistributionInput,
  ContractPaymentInput,
  ContractUserInput,
  parseDefaultOrders,
} from './subscription-contract.builder';
import { ContractShare, SubscriptionContractData } from './subscription-contract.interface';
import sharp = require('sharp');

const LOGO_MAX_SIZE_PX = 240;

@Injectable()
export class SubscriptionContractService {
  private readonly logger = new Logger(SubscriptionContractService.name);

  constructor(
    @InjectRepository(CsaSubscriptionEntity)
    private readonly subscriptionsRepo: Repository<CsaSubscriptionEntity>,
    @InjectRepository(DistributionEntity)
    private readonly distributionsRepo: Repository<DistributionEntity>,
    @InjectRepository(ProductEntity)
    private readonly productsRepo: Repository<ProductEntity>,
    @InjectRepository(OperationEntity)
    private readonly operationsRepo: Repository<OperationEntity>,
    @InjectRepository(FileEntity)
    private readonly filesRepo: Repository<FileEntity>,
    private readonly csaSubscriptionsService: CsaSubscriptionsService,
    private readonly userGroupsService: UserGroupsService,
    private readonly subscriptionSharesService: SubscriptionSharesService,
  ) {}

  findSubscription(subscriptionId: number): Promise<CsaSubscriptionEntity | undefined> {
    return this.subscriptionsRepo.findOne(subscriptionId);
  }

  /**
   * The subscriber(s), the catalog managers and the members managers can download the contract
   */
  async canAccess(user: UserEntity, subscription: CsaSubscriptionEntity): Promise<boolean> {
    if (subscription.userId === user.id || subscription.userId2 === user.id) return true;
    const catalog = await subscription.catalog;
    if (await this.userGroupsService.canManageCatalog(user, catalog)) return true;
    return this.userGroupsService.canManageMembers(user, catalog.groupId);
  }

  /**
   * Catalog option "Activer la génération de contrat PDF" (CatalogFlags.ContractPdfEnabled, set in camap-hx)
   */
  async isEnabled(subscription: CsaSubscriptionEntity): Promise<boolean> {
    const catalog = await subscription.catalog;
    return hasFlag(CatalogFlags.ContractPdfEnabled, catalog.flags);
  }

  async buildContractData(subscription: CsaSubscriptionEntity, editionDate: Date): Promise<SubscriptionContractData> {
    const catalog = await subscription.catalog;
    const [group, vendor, coordinator, member, member2] = await Promise.all([
      catalog.group,
      catalog.vendor,
      catalog.user,
      subscription.user,
      subscription.userId2 && subscription.user2 ? subscription.user2 : Promise.resolve(undefined),
    ]);

    const catalogDistributions = await this.distributionsRepo.find({
      where: { catalogId: catalog.id },
      order: { raw_date: 'ASC' },
    });
    const subscriptionDistributions = await this.findSubscriptionDistributions(subscription);

    const orders = await this.csaSubscriptionsService.findUserOrdersBySubscription(subscription.id);
    const productIds = [
      ...new Set([
        ...parseDefaultOrders(subscription.defaultOrders).map((order) => order.productId),
        ...orders.map((order) => order.productId),
      ]),
    ];
    const products = productIds.length > 0 ? await this.productsRepo.find({ where: { id: In(productIds) } }) : [];

    const [payments, groupLogo, vendorLogo] = await Promise.all([
      this.findPayments(subscription),
      this.loadLogo(group.imageId),
      this.loadLogo(vendor.imageId),
    ]);

    // after a merge of distributions, an absence may be for one of the baskets only (Subscription.isAbsentAt() in camap-hx)
    const orderedIds = new Set(orders.filter(({ quantity }) => quantity > 0).map(({ distributionId }) => distributionId));
    const absentDistribIds = subscription.absentDistribIds
      ?.split(',')
      .filter((id) => !orderedIds.has(Number(id)))
      .join(',');

    const firstDistribution = catalogDistributions[0];
    const lastDistribution = catalogDistributions[catalogDistributions.length - 1];

    return buildSubscriptionContractData({
      editionDate,
      subscription: {
        id: subscription.id,
        startDate: subscription.startDate,
        endDate: subscription.endDate,
        defaultOrders: subscription.defaultOrders,
        absentDistribIds: absentDistribIds || null,
      },
      catalog: {
        name: catalog.name,
        type: catalog.type,
        description: catalog.description,
        distribMinOrdersTotal: catalog.distribMinOrdersTotal,
        catalogMinOrdersTotal: catalog.catalogMinOrdersTotal,
        absentDistribsMaxNb: catalog.absentDistribsMaxNb,
        absencesStartDate: catalog.absencesStartDate,
        absencesEndDate: catalog.absencesEndDate,
        firstDistributionDate: firstDistribution ? firstDistribution.raw_date : catalog.startDate,
        lastDistributionDate: lastDistribution ? lastDistribution.raw_date : catalog.endDate,
        distributionsNb: catalogDistributions.length,
      },
      group: {
        name: group.name,
      },
      members: [member, member2]
        .filter((user): user is UserEntity => !!user)
        .map((user) => this.toUserInput(user)),
      vendor: {
        name: vendor.name,
        peopleName: vendor.peopleName,
        email: vendor.email,
        showEmail: vendor.showEmail,
        phone: vendor.phone,
        showPhone: vendor.showPhone,
        address1: vendor.address1,
        address2: vendor.address2,
        zipCode: vendor.zipCode,
        city: vendor.city,
        companyNumber: vendor.companyNumber,
      },
      coordinator: coordinator ? this.toUserInput(coordinator) : null,
      subscriptionDistributions,
      products: products.map((product) => ({
        id: product.id,
        name: product.name,
        price: product.price,
        qt: product.qt,
        unitType: product.unitType,
      })),
      orders: orders.map((order) => ({
        productId: order.productId,
        quantity: order.quantity,
        productPrice: order.productPrice,
      })),
      // same computation as CsaSubscriptionsService.getTotalPrice (fees included)
      realOrdersTotal: computeUserOrdersAmount(orders),
      payments,
      shares: await this.findShares(subscription, [member, member2]),
      groupLogo,
      vendorLogo,
    });
  }

  private async findShares(
    subscription: CsaSubscriptionEntity,
    members: (UserEntity | undefined)[],
  ): Promise<ContractShare[]> {
    if (!subscription.splitPayments || !subscription.userId2) return [];

    const shares = (await this.subscriptionSharesService.getShares([subscription.id])).get(subscription.id) ?? [];
    return shares.flatMap(({ userId, ordersTotal, balance }) => {
      const member = members.find((user) => user?.id === userId);
      if (!member) return [];
      return [{ name: formatUserName(member), total: ordersTotal, remaining: Math.max(-balance, 0) }];
    });
  }

  private toUserInput(user: UserEntity): ContractUserInput {
    return {
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
      address1: user.address1,
      address2: user.address2,
      zipCode: user.zipCode,
      city: user.city,
    };
  }

  /**
   * Same rule as SubscriptionService.getSubscriptionDistributions('allIncludingAbsences') in camap-hx
   */
  private async findSubscriptionDistributions(
    subscription: CsaSubscriptionEntity,
  ): Promise<ContractDistributionInput[]> {
    const distributions = await this.distributionsRepo.find({
      where: {
        catalogId: subscription.catalogId,
        raw_date: MoreThanOrEqual(subscription.startDate),
        raw_end: LessThanOrEqual(subscription.endDate),
      },
      order: { raw_date: 'ASC' },
    });

    return Promise.all(
      distributions.map(async (distribution) => {
        const place = await distribution.place;
        return {
          id: distribution.id,
          start: distribution.raw_date as Date,
          end: (distribution.raw_end ?? distribution.raw_date) as Date,
          place: place
            ? {
                name: place.name,
                address1: place.address1,
                address2: place.address2,
                zipCode: place.zipCode,
                city: place.city,
              }
            : null,
        };
      }),
    );
  }

  private async findPayments(subscription: CsaSubscriptionEntity): Promise<ContractPaymentInput[]> {
    const operations = await this.operationsRepo.find({
      where: { subscriptionId: subscription.id, type: OperationType.Payment },
    });
    return operations.map((operation) => {
      const data = operation.data as PaymentOperationTypeData | null;
      return {
        date: operation.date,
        amount: operation.amount,
        type: data?.type ?? null,
      };
    });
  }

  /**
   * Load a logo as a PNG data URL (pdfmake only supports PNG and JPEG).
   * A broken image must not prevent the contract from being generated.
   */
  private async loadLogo(fileId: number | null): Promise<string | null> {
    if (!fileId) return null;
    const file = await this.filesRepo.findOne(fileId);
    if (!file?.data) return null;
    try {
      const png = await sharp(file.data)
        .resize(LOGO_MAX_SIZE_PX, LOGO_MAX_SIZE_PX, { fit: 'inside', withoutEnlargement: true })
        .png()
        .toBuffer();
      return `data:image/png;base64,${png.toString('base64')}`;
    } catch (error) {
      this.logger.warn(`Unable to convert logo file #${fileId} for a subscription contract: ${error}`);
      return null;
    }
  }
}
