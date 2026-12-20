import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { format } from 'date-fns';
import { utcToZonedTime } from 'date-fns-tz';
import { fr } from 'date-fns/locale';
import { Repository } from 'typeorm';
import { TZ_PARIS } from '../../common/constants';
import { CsaSubscriptionEntity } from '../../groups/entities/csa-subscription.entity';
import { MailsService } from '../../mails/mails.service';
import { DigestType, NotificationMailEntity } from '../../mails/models/notification-mail.entity';
import { DistributionEntity } from '../../shop/entities/distribution.entity';
import { VariableService } from '../../tools/variable.service';
import { UserEntity } from '../../users/models/user.entity';
import { CatalogEntity } from '../../vendors/entities/catalog.entity';
import {
  AppliedDefaultOrder,
  computeOrderedTotal,
  getAdjustedOrders,
  getOrderedInactiveProducts,
} from '../default-orders';

export interface DefaultOrderNotificationContext {
  subscription: CsaSubscriptionEntity;
  member: UserEntity;
  catalog: CatalogEntity;
  distribution: DistributionEntity;
  /** the default order was empty: the distribution whose orders were reproduced */
  reproducedDistribution?: DistributionEntity | null;
}

const formatNumber = (value: number): string => `${Math.round(value * 100) / 100}`.replace('.', ',');

export const formatPrice = (value: number): string => `${value.toFixed(2).replace('.', ',')} €`;

/** camap-hx User.getName */
export const formatMemberName = (member: Pick<UserEntity, 'firstName' | 'lastName'>): string =>
  `${member.lastName.toUpperCase()} ${member.firstName}`;

export const formatDistributionDate = (date: Date): string =>
  format(utcToZonedTime(date, TZ_PARIS), 'EEEE d MMMM yyyy', { locale: fr });

export const describeAdjustedOrder = (order: AppliedDefaultOrder): string =>
  order.ordered <= 0
    ? `${order.productName} : stock épuisé, non commandé (demandé : ${formatNumber(order.requested)})`
    : `${order.productName} : ${formatNumber(order.ordered)} commandé(s) au lieu de ${formatNumber(order.requested)}`;

/**
 * Notifications of the default orders job, written in the NotificationMail table:
 * camap-hx sends them in the hourly digests (member and coordinator).
 * The subject is the unique key of a notification in a digest.
 */
@Injectable()
export class DefaultOrdersNotificationsService {
  constructor(
    @InjectRepository(NotificationMailEntity)
    private readonly notificationsRepo: Repository<NotificationMailEntity>,
    private readonly mailsService: MailsService,
    private readonly variableService: VariableService,
  ) {}

  /**
   * - nothing ordered from an empty default order without previous order: the coordinator is notified;
   * - default order (or previous order) applied: the member is notified, with the adjustments
   *   if the stock was not sufficient;
   * - default order adjusted for lack of stock or with disabled products: the coordinator is notified too,
   *   with a warning below the distribution minimum.
   */
  async notify(context: DefaultOrderNotificationContext, appliedOrders: AppliedDefaultOrder[]): Promise<void> {
    if (!appliedOrders.length) {
      await this.notifyCoordinatorOfEmptyDefaultOrder(context);
      return;
    }
    await this.notifyMember(context, appliedOrders);
    if (getAdjustedOrders(appliedOrders).length || getOrderedInactiveProducts(appliedOrders).length) {
      await this.notifyCoordinatorOfDefaultOrderToCheck(context, appliedOrders);
    }
  }

  /**
   * The vendor is disabled: no default order was applied at the distribution.
   * One notification per distribution, listing the members without order.
   */
  async notifyCoordinatorOfDisabledVendor(
    catalog: CatalogEntity,
    distribution: DistributionEntity,
    vendorName: string,
    members: Pick<UserEntity, 'firstName' | 'lastName'>[],
  ): Promise<void> {
    if (catalog.userId === null) return;
    const html = await this.render('notification-defaultOrderVendorDisabled.twig', {
      vendorName,
      memberNames: members.map(formatMemberName),
      distributionDate: this.getDistributionDate(distribution),
      catalogName: catalog.name,
    });
    const subject = `DEFAULT_ORDER_VENDOR_DISABLED(${distribution.id})`;
    await this.save(DigestType.COORDINATOR_HOURLY, subject, catalog.groupId, catalog.userId, html);
  }

  private async notifyMember(
    { subscription, catalog, distribution, reproducedDistribution }: DefaultOrderNotificationContext,
    appliedOrders: AppliedDefaultOrder[],
  ): Promise<void> {
    const html = await this.render('notification-defaultOrderApplied.twig', {
      ...this.getOrdersParameters(appliedOrders),
      reproducedDistributionDate: this.getReproducedDistributionDate(reproducedDistribution),
      distributionDate: this.getDistributionDate(distribution),
      catalogName: catalog.name,
    });
    await this.save(DigestType.HOURLY, `DEFAULT_ORDER(${catalog.id})`, catalog.groupId, subscription.userId, html);
  }

  private async notifyCoordinatorOfDefaultOrderToCheck(
    { subscription, member, catalog, distribution, reproducedDistribution }: DefaultOrderNotificationContext,
    appliedOrders: AppliedDefaultOrder[],
  ): Promise<void> {
    if (catalog.userId === null) return;
    const html = await this.render('notification-defaultOrderToCheck.twig', {
      ...this.getOrdersParameters(appliedOrders),
      reproducedDistributionDate: this.getReproducedDistributionDate(reproducedDistribution),
      inactiveProductNames: getOrderedInactiveProducts(appliedOrders).map((order) => order.productName),
      memberName: formatMemberName(member),
      distributionDate: this.getDistributionDate(distribution),
      catalogName: catalog.name,
      belowMinimum: computeOrderedTotal(appliedOrders) < catalog.distribMinOrdersTotal,
      distribMinOrdersTotal: formatPrice(catalog.distribMinOrdersTotal),
    });
    // one subject per subscription and distribution, so that the digest keeps every member
    const subject = `DEFAULT_ORDER_CHECK(${subscription.id},${distribution.id})`;
    await this.save(DigestType.COORDINATOR_HOURLY, subject, catalog.groupId, catalog.userId, html);
  }

  private async notifyCoordinatorOfEmptyDefaultOrder({
    subscription,
    member,
    catalog,
    distribution,
  }: DefaultOrderNotificationContext): Promise<void> {
    if (catalog.userId === null) return;
    const html = await this.render('notification-defaultOrderEmpty.twig', {
      memberName: formatMemberName(member),
      distributionDate: this.getDistributionDate(distribution),
      catalogName: catalog.name,
      distribMinOrdersTotal: formatPrice(catalog.distribMinOrdersTotal),
    });
    const subject = `DEFAULT_ORDER_EMPTY(${subscription.id},${distribution.id})`;
    await this.save(DigestType.COORDINATOR_HOURLY, subject, catalog.groupId, catalog.userId, html);
  }

  private getOrdersParameters(appliedOrders: AppliedDefaultOrder[]): Record<string, unknown> {
    return {
      orderedLines: appliedOrders
        .filter((order) => order.ordered > 0)
        .map((order) => ({ quantity: formatNumber(order.ordered), productName: order.productName })),
      orderedTotal: formatPrice(computeOrderedTotal(appliedOrders)),
      adjustedLines: getAdjustedOrders(appliedOrders).map((order) => ({ description: describeAdjustedOrder(order) })),
    };
  }

  private getReproducedDistributionDate(reproducedDistribution: DistributionEntity | null | undefined): string | null {
    if (!reproducedDistribution) return null;
    return this.getDistributionDate(reproducedDistribution);
  }

  private getDistributionDate(distribution: DistributionEntity): string {
    if (!distribution.date) throw new Error(`Distribution ${distribution.id} has no date`);
    return formatDistributionDate(distribution.date);
  }

  private async render(template: string, parameters: Record<string, unknown>): Promise<string> {
    const theme = await this.variableService.getTheme();
    return this.mailsService.renderTwing(template, { ...parameters, theme });
  }

  private async save(
    digest: DigestType,
    subject: string,
    groupId: number,
    recipientId: number,
    html: string,
  ): Promise<void> {
    await this.notificationsRepo.save(
      this.notificationsRepo.create({ digest, subject, groupId, recipientId, htmlBody: html, textBody: html }),
    );
  }
}
