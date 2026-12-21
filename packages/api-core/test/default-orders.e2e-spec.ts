import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { StockTracking, StockTrackingPerDistribution } from 'camap-common';
import { addDays, addHours, addMinutes, subDays } from 'date-fns';
import { zonedTimeToUtc } from 'date-fns-tz';
import * as request from 'supertest';
import { Repository } from 'typeorm';
import { TZ_PARIS } from '../src/common/constants';
import { DEFAULT_ORDERS_RUN_ENDPOINT } from '../src/default-orders/default-orders-run-enabled.guard';
import { formatDistributionDate } from '../src/default-orders/services/default-orders-notifications.service';
import { DefaultOrdersService } from '../src/default-orders/services/default-orders.service';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { CsaSubscriptionEntity } from '../src/groups/entities/csa-subscription.entity';
import { GroupEntity } from '../src/groups/entities/group.entity';
import { UserGroupEntity } from '../src/groups/entities/user-group.entity';
import { CsaSubscriptionsService } from '../src/groups/services/csa-subscriptions.service';
import { DigestType, NotificationMailEntity } from '../src/mails/models/notification-mail.entity';
import { OperationEntity } from '../src/payments/entities/operation.entity';
import { OperationType } from '../src/payments/OperationType';
import { BasketEntity, BasketStatus } from '../src/shop/entities/basket.entity';
import { DistributionEntity } from '../src/shop/entities/distribution.entity';
import { UserOrderEntity } from '../src/shop/entities/user-order.entity';
import { UserOrdersService } from '../src/shop/services/user-orders.service';
import { InsufficientStockError, OrderCreationError } from '../src/shop/user-orders.errors';
import { ErrorEntity } from '../src/tools/models/error.entity';
import { RightSite, UserEntity } from '../src/users/models/user.entity';
import { CatalogEntity, CatalogFlags } from '../src/vendors/entities/catalog.entity';
import { ProductEntity } from '../src/vendors/entities/product.entity';
import { ProductDistributionStockEntity } from '../src/vendors/entities/productDistributionStock.entity';
import { VendorEntity } from '../src/vendors/entities/vendor.entity';
import { ProductStockService } from '../src/vendors/services/product-stock.service';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

/**
 * Dates of the database are Paris wall-clock times. Tests run with TZ=UTC:
 * a Date written in the database is a wall-clock time expressed in UTC (ie. 09:30Z is 09:30 in Paris).
 */
const FIRST_SLOT = new Date('2026-12-20T00:00:00Z');

interface Scenario {
  /** simulated run date: 5 minutes after the end of the hour of the order end date */
  now: Date;
  group: GroupEntity;
  coordinator: UserEntity;
  catalog: CatalogEntity;
  distribution: DistributionEntity;
}

interface ScenarioOptions {
  distribMinOrdersTotal?: number;
  withCoordinator?: boolean;
  absentDistribsMaxNb?: number;
}

describe('Default orders (e2e)', () => {
  let helper: TestContextHelper;
  let app: INestApplication;
  let gens: DatasetGenerators;
  let defaultOrdersService: DefaultOrdersService;
  let slot = 0;

  const repo = <T>(entity: new () => T): Repository<T> => app.get<Repository<T>>(getRepositoryToken(entity));

  /**
   * A catalog with a minimum per distribution and stock management, and a distribution
   * whose orders close in its own hour (each scenario uses a distinct hour)
   */
  const createScenario = async ({
    distribMinOrdersTotal = 10,
    withCoordinator = true,
    absentDistribsMaxNb = 5,
  }: ScenarioOptions = {}): Promise<Scenario> => {
    const hourStart = addHours(FIRST_SLOT, 2 * slot);
    slot += 1;
    const group = await gens.genGroup({});
    const coordinator = await gens.genUser({});
    const catalog = await gens.genCatalog({
      groupIdOrdEntity: group,
      distribMinOrdersTotal,
      flags: [CatalogFlags.UsersCanOrder, CatalogFlags.StockManagement],
      contactIdOrEntity: withCoordinator ? coordinator : undefined,
      absentDistribsMaxNb,
    });
    const multiDistrib = await gens.genMultiDistrib({ groupIdOrEntity: group });
    const distribution = await gens.genDistribution({
      catalogIdOrEntity: catalog,
      multiDistribIdOrEntity: multiDistrib,
      orderStartDate: subDays(hourStart, 10),
      orderEndDate: addMinutes(hourStart, 30),
      date: addDays(hourStart, 3),
      end: addHours(addDays(hourStart, 3), 2),
    });
    const now = zonedTimeToUtc(addMinutes(addHours(hourStart, 1), 5), TZ_PARIS);
    return { now, group, coordinator, catalog, distribution };
  };

  const createSubscription = async (
    { group, catalog, distribution }: Scenario,
    defaultOrders: { productId: number; quantity: number; productPrice?: number }[] | null,
    absentDistribIds: number[] = [],
  ): Promise<CsaSubscriptionEntity> => {
    const member = await gens.genUser({});
    await gens.genUserGroup({ userIdOrEntity: member, groupIdOrEntity: group });
    return gens.genCsaSubscription({
      catalogIdOrEntity: catalog,
      userIdOrEntity: member,
      startDate: subDays(distribution.raw_date, 30),
      endDate: addDays(distribution.raw_date, 60),
      defaultOrders,
      absentDistribIds,
    });
  };

  const findOrders = (subscription: CsaSubscriptionEntity, distribution: DistributionEntity) =>
    repo(UserOrderEntity).find({
      where: { subscriptionId: subscription.id, distributionId: distribution.id },
      order: { id: 'ASC' },
    });

  const findTotalOperation = (subscription: CsaSubscriptionEntity) =>
    repo(OperationEntity).findOne({ subscriptionId: subscription.id, type: OperationType.SubscriptionTotal });

  const findNotifications = (recipientId: number) =>
    repo(NotificationMailEntity).find({ where: { recipientId }, order: { id: 'ASC' } });

  beforeAll(async () => {
    helper = await initTestApp();
    app = helper.app;
    gens = await helper.getGenerators();
    defaultOrdersService = app.get(DefaultOrdersService);
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  describe('DefaultOrdersService.run', () => {
    it('applies the default order, updates the debit and the balance, and notifies the member', async () => {
      const scenario = await createScenario();
      const bread = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, name: 'Pain', price: 3.4 });
      const subscription = await createSubscription(scenario, [{ productId: bread.id, quantity: 2 }]);

      const summary = await defaultOrdersService.run(scenario.now);

      expect(summary).toMatchObject({ executed: true, distributions: 1, subscriptions: 1, applied: 1, errors: 0 });
      const orders = await findOrders(subscription, scenario.distribution);
      expect(orders).toHaveLength(1);
      expect(orders[0]).toMatchObject({ productId: bread.id, quantity: 2, productPrice: 3.4, userId: subscription.userId });

      const basket = await repo(BasketEntity).findOne(orders[0].basketId);
      expect(basket).toMatchObject({
        userId: subscription.userId,
        multiDistribId: scenario.distribution.multiDistribId,
        status: BasketStatus.CONFIRMED,
        num: 1,
      });

      expect((await findTotalOperation(subscription))?.amount).toBe(-6.8);
      const userGroup = await repo(UserGroupEntity).findOne({ userId: subscription.userId, groupId: scenario.group.id });
      expect(userGroup?.balance).toBe(-6.8);

      const memberNotifications = await findNotifications(subscription.userId);
      expect(memberNotifications).toHaveLength(1);
      expect(memberNotifications[0]).toMatchObject({
        digest: DigestType.HOURLY,
        subject: `DEFAULT_ORDER(${scenario.catalog.id})`,
        groupId: scenario.group.id,
      });
      expect(memberNotifications[0].htmlBody).toContain('2 x Pain');
      expect(memberNotifications[0].htmlBody).not.toContain('faute de stock');
      expect(await findNotifications(scenario.coordinator.id)).toHaveLength(0);
    });

    it('orders the available stock, then nothing once sold out, and keeps processing the next subscriptions', async () => {
      const scenario = await createScenario({ distribMinOrdersTotal: 30 });
      const fruits = await gens.genProduct({
        catalogIdOrEntity: scenario.catalog,
        name: 'Plateau fruits',
        price: 25,
        stock: 10,
        stockTracking: StockTracking.Global,
      });
      const juice = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, name: 'Jus', price: 4 });
      const first = await createSubscription(scenario, [{ productId: fruits.id, quantity: 12 }]);
      const second = await createSubscription(scenario, [{ productId: fruits.id, quantity: 1 }]);
      const third = await createSubscription(scenario, [{ productId: juice.id, quantity: 1 }]);

      const summary = await defaultOrdersService.run(scenario.now);

      expect(summary).toMatchObject({ subscriptions: 3, adjusted: 1, nothingOrdered: 1, applied: 1, errors: 0 });
      expect((await findOrders(first, scenario.distribution)).map((o) => o.quantity)).toEqual([10]);
      expect(await findOrders(second, scenario.distribution)).toHaveLength(0);
      expect((await findOrders(third, scenario.distribution)).map((o) => o.quantity)).toEqual([1]);
      expect((await findTotalOperation(first))?.amount).toBe(-250);

      const [firstNotification] = await findNotifications(first.userId);
      expect(firstNotification.htmlBody).toContain('le stock de certains produits était insuffisant');
      expect(firstNotification.htmlBody).toContain('Plateau fruits : 10 commandé(s) au lieu de 12');
      const [secondNotification] = await findNotifications(second.userId);
      expect(secondNotification.htmlBody).toContain("Aucun produit n'a pu être commandé");
      expect(secondNotification.htmlBody).toContain('Plateau fruits : stock épuisé, non commandé');

      const coordinatorNotifications = await findNotifications(scenario.coordinator.id);
      expect(coordinatorNotifications.map((n) => [n.digest, n.subject])).toEqual([
        [DigestType.COORDINATOR_HOURLY, `DEFAULT_ORDER_CHECK(${first.id},${scenario.distribution.id})`],
        [DigestType.COORDINATOR_HOURLY, `DEFAULT_ORDER_CHECK(${second.id},${scenario.distribution.id})`],
      ]);
      expect(coordinatorNotifications[0].htmlBody).not.toContain('inférieure au minimum');
      expect(coordinatorNotifications[1].htmlBody).toContain('inférieure au minimum de 30,00 €');
    });

    it('orders the other products of a default order when one of them is short', async () => {
      const scenario = await createScenario();
      const herbs = await gens.genProduct({
        catalogIdOrEntity: scenario.catalog,
        name: 'Bouquet garni',
        price: 2,
        stock: 1,
        stockTracking: StockTracking.PerDistribution,
        stockTrackingPerDistrib: StockTrackingPerDistribution.AlwaysTheSame,
      });
      const tea = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, name: 'Tisane', price: 4.5 });
      const subscription = await createSubscription(scenario, [
        { productId: herbs.id, quantity: 2 },
        { productId: tea.id, quantity: 1 },
      ]);

      const summary = await defaultOrdersService.run(scenario.now);

      expect(summary).toMatchObject({ adjusted: 1, errors: 0 });
      const orders = await findOrders(subscription, scenario.distribution);
      expect(orders.map((o) => [o.productId, o.quantity])).toEqual([
        [herbs.id, 1],
        [tea.id, 1],
      ]);
      expect((await findTotalOperation(subscription))?.amount).toBe(-6.5);
    });

    it('records one line per unit for a multiweight product, within the stock', async () => {
      const scenario = await createScenario();
      const chicken = await gens.genProduct({
        catalogIdOrEntity: scenario.catalog,
        name: 'Poulet',
        price: 12,
        stock: 3,
        stockTracking: StockTracking.PerDistribution,
        stockTrackingPerDistrib: StockTrackingPerDistribution.AlwaysTheSame,
        multiWeight: true,
        variablePrice: true,
      });
      const subscription = await createSubscription(scenario, [{ productId: chicken.id, quantity: 5 }]);

      await defaultOrdersService.run(scenario.now);

      expect((await findOrders(subscription, scenario.distribution)).map((o) => o.quantity)).toEqual([1, 1, 1]);
    });

    // shapes found in production data
    it('orders a decimal quantity of a bulk product and ignores a stock whose tracking is disabled', async () => {
      const scenario = await createScenario();
      const flour = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, name: 'Farine', price: 2, bulk: true });
      const untrackedStock = await gens.genProduct({
        catalogIdOrEntity: scenario.catalog,
        name: 'Huile',
        price: 9,
        stock: 1,
        stockTracking: StockTracking.Disabled,
      });
      const subscription = await createSubscription(scenario, [
        { productId: flour.id, quantity: 1.5, productPrice: 2 },
        { productId: untrackedStock.id, quantity: 3, productPrice: 9 },
      ]);

      const summary = await defaultOrdersService.run(scenario.now);

      expect(summary).toMatchObject({ applied: 1, errors: 0 });
      expect((await findOrders(subscription, scenario.distribution)).map((o) => [o.productId, o.quantity])).toEqual([
        [flour.id, 1.5],
        [untrackedStock.id, 3],
      ]);
      expect((await findTotalOperation(subscription))?.amount).toBe(-30);
    });

    it('skips absent subscriptions and subscriptions that already have an order', async () => {
      const scenario = await createScenario({ absentDistribsMaxNb: 2 });
      const bread = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, price: 3 });
      const defaultOrder = [{ productId: bread.id, quantity: 1 }];
      const absent = await createSubscription(scenario, defaultOrder, [scenario.distribution.id]);
      // the 3rd absence is beyond the catalog maximum: ignored, like camap-hx
      const absentBeyondMax = await createSubscription(scenario, defaultOrder, [999998, 999999, scenario.distribution.id]);
      const alreadyOrdered = await createSubscription(scenario, defaultOrder);
      await gens.genUserOrder({
        quantity: 4,
        productPrice: 3,
        productIdOrEntity: bread,
        distributionIdOrEntity: scenario.distribution,
        userIdOrEntity: alreadyOrdered.userId,
        csaSubscriptionIdOrEntity: alreadyOrdered,
      });

      const summary = await defaultOrdersService.run(scenario.now);

      expect(summary).toMatchObject({ subscriptions: 1, applied: 1 });
      expect(await findOrders(absent, scenario.distribution)).toHaveLength(0);
      expect(await findOrders(absentBeyondMax, scenario.distribution)).toHaveLength(1);
      expect((await findOrders(alreadyOrdered, scenario.distribution)).map((o) => o.quantity)).toEqual([4]);
    });

    it('reproduces the orders of the closest previous distribution when the default order is empty', async () => {
      const scenario = await createScenario();
      const bread = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, name: 'Pain', price: 3 });
      const juice = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, name: 'Jus', price: 4 });
      const subscription = await createSubscription(scenario, [{ productId: bread.id, quantity: 0 }]);
      const otherSubscription = await createSubscription(scenario, null);
      const distributionAt = (days: number) => {
        const date = addDays(scenario.distribution.raw_date, days);
        return gens.genDistribution({ catalogIdOrEntity: scenario.catalog, date, end: addHours(date, 2) });
      };
      const order = async (
        orderSubscription: CsaSubscriptionEntity,
        distribution: DistributionEntity,
        product: ProductEntity,
        quantity: number,
      ) =>
        gens.genUserOrder({
          quantity,
          productPrice: product.price,
          productIdOrEntity: product,
          distributionIdOrEntity: distribution,
          userIdOrEntity: orderSubscription.userId,
          csaSubscriptionIdOrEntity: orderSubscription,
        });
      const older = await distributionAt(-14);
      const previous = await distributionAt(-7);
      const cancelled = await distributionAt(-3);
      const absent = await distributionAt(-2);
      const next = await distributionAt(7);
      await order(subscription, older, bread, 5);
      await order(subscription, previous, bread, 1);
      await order(subscription, previous, juice, 2);
      await order(subscription, previous, bread, 1);
      // an order cancelled with a quantity of 0 is not an order
      await order(subscription, cancelled, bread, 0);
      // the closest orders of another subscription are ignored
      await order(otherSubscription, absent, juice, 1);
      // an order of a later distribution is ignored
      await order(subscription, next, bread, 9);

      const summary = await defaultOrdersService.run(scenario.now);

      expect(summary).toMatchObject({ subscriptions: 2, applied: 2, previousOrderReproduced: 2, errors: 0 });
      expect((await findOrders(subscription, scenario.distribution)).map((o) => [o.productId, o.quantity])).toEqual([
        [bread.id, 2],
        [juice.id, 2],
      ]);
      expect((await findOrders(otherSubscription, scenario.distribution)).map((o) => [o.productId, o.quantity])).toEqual([
        [juice.id, 1],
      ]);
      // the reproduced orders don't become the default order
      const reloaded = await repo(CsaSubscriptionEntity).findOne(subscription.id);
      expect(reloaded?.defaultOrders).toBe(subscription.defaultOrders);
      // every order of the subscription: older, previous, next, and the reproduced orders (2 breads, 2 juices)
      expect((await findTotalOperation(subscription))?.amount).toBe(-(5 * 3 + (2 * 3 + 2 * 4) + 9 * 3 + (2 * 3 + 2 * 4)));

      const [memberNotification] = await findNotifications(subscription.userId);
      expect(memberNotification.subject).toBe(`DEFAULT_ORDER(${scenario.catalog.id})`);
      expect(memberNotification.htmlBody).toContain('votre commande par défaut est vide');
      expect(memberNotification.htmlBody).toContain(
        `votre commande de la distribution précédente, celle du <b>${formatDistributionDate(previous.date)}</b>`,
      );
      expect(memberNotification.htmlBody).toContain('a été reproduite automatiquement.');
      expect(memberNotification.htmlBody).toContain('2 x Pain');
      expect(memberNotification.htmlBody).toContain('2 x Jus');
      expect(memberNotification.htmlBody).toContain('Vous pouvez définir une commande par défaut');
      expect(await findNotifications(scenario.coordinator.id)).toHaveLength(0);
    });

    it('reproduces the previous orders within the stock and warns the coordinator', async () => {
      const scenario = await createScenario({ distribMinOrdersTotal: 30 });
      const fruits = await gens.genProduct({
        catalogIdOrEntity: scenario.catalog,
        name: 'Plateau fruits',
        price: 25,
        stock: 1,
        stockTracking: StockTracking.PerDistribution,
        stockTrackingPerDistrib: StockTrackingPerDistribution.AlwaysTheSame,
      });
      const subscription = await createSubscription(scenario, []);
      const date = subDays(scenario.distribution.raw_date, 7);
      const previous = await gens.genDistribution({ catalogIdOrEntity: scenario.catalog, date, end: addHours(date, 2) });
      await gens.genUserOrder({
        quantity: 2,
        productPrice: 25,
        productIdOrEntity: fruits,
        distributionIdOrEntity: previous,
        userIdOrEntity: subscription.userId,
        csaSubscriptionIdOrEntity: subscription,
      });

      const summary = await defaultOrdersService.run(scenario.now);

      expect(summary).toMatchObject({ adjusted: 1, previousOrderReproduced: 1, errors: 0 });
      expect((await findOrders(subscription, scenario.distribution)).map((o) => o.quantity)).toEqual([1]);
      const [memberNotification] = await findNotifications(subscription.userId);
      expect(memberNotification.htmlBody).toContain(
        'a été reproduite automatiquement, mais le stock de certains produits était insuffisant',
      );
      expect(memberNotification.htmlBody).toContain('Plateau fruits : 1 commandé(s) au lieu de 2');
      const [coordinatorNotification] = await findNotifications(scenario.coordinator.id);
      expect(coordinatorNotification.subject).toBe(`DEFAULT_ORDER_CHECK(${subscription.id},${scenario.distribution.id})`);
      expect(coordinatorNotification.htmlBody).toContain('étant vide, sa commande de la distribution du');
      expect(coordinatorNotification.htmlBody).toContain(
        `<b>${formatDistributionDate(previous.date)}</b> a été reproduite à la distribution du`,
      );
      expect(coordinatorNotification.htmlBody).toContain('inférieure au minimum de 30,00 €');
    });

    // production case: a weighed chicken (quantity 1.0434) could not be reproduced
    it('reproduces the weighed orders as a number of units', async () => {
      const scenario = await createScenario();
      const chicken = await gens.genProduct({
        catalogIdOrEntity: scenario.catalog,
        name: 'Petit Poulet',
        price: 21.5,
        multiWeight: true,
        variablePrice: true,
      });
      const ham = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, name: 'Jambon', price: 5, variablePrice: true });
      const flour = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, name: 'Farine', price: 2, bulk: true });
      const subscription = await createSubscription(scenario, null);
      const date = subDays(scenario.distribution.raw_date, 7);
      const previous = await gens.genDistribution({ catalogIdOrEntity: scenario.catalog, date, end: addHours(date, 2) });
      const weighedOrders: [ProductEntity, number][] = [
        [chicken, 1.04342857142857],
        // a heavy chicken is still one chicken
        [chicken, 1.6],
        [ham, 2.1],
        [flour, 1.25],
      ];
      for (const [product, quantity] of weighedOrders) {
        await gens.genUserOrder({
          quantity,
          productPrice: product.price,
          productIdOrEntity: product,
          distributionIdOrEntity: previous,
          userIdOrEntity: subscription.userId,
          csaSubscriptionIdOrEntity: subscription,
        });
      }

      const summary = await defaultOrdersService.run(scenario.now);

      expect(summary).toMatchObject({ applied: 1, previousOrderReproduced: 1, errors: 0 });
      expect((await findOrders(subscription, scenario.distribution)).map((o) => [o.productId, o.quantity])).toEqual([
        [chicken.id, 1],
        [chicken.id, 1],
        [ham.id, 2],
        [flour.id, 1.25],
      ]);
    });

    it('notifies the coordinator when the default order is empty and there is no previous order', async () => {
      const scenario = await createScenario();
      const subscription = await createSubscription(scenario, null);
      const zeroQuantities = await createSubscription(scenario, [{ productId: 1, quantity: 0 }]);
      // an order of a later distribution is not a previous order
      const product = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, price: 2 });
      const date = addDays(scenario.distribution.raw_date, 7);
      const next = await gens.genDistribution({ catalogIdOrEntity: scenario.catalog, date, end: addHours(date, 2) });
      await gens.genUserOrder({
        quantity: 1,
        productPrice: 2,
        productIdOrEntity: product,
        distributionIdOrEntity: next,
        userIdOrEntity: subscription.userId,
        csaSubscriptionIdOrEntity: subscription,
      });

      const summary = await defaultOrdersService.run(scenario.now);

      expect(summary).toMatchObject({ subscriptions: 2, nothingOrdered: 2, previousOrderReproduced: 0 });
      expect(await findNotifications(subscription.userId)).toHaveLength(0);
      const coordinatorNotifications = await findNotifications(scenario.coordinator.id);
      expect(coordinatorNotifications.map((n) => n.subject)).toEqual([
        `DEFAULT_ORDER_EMPTY(${subscription.id},${scenario.distribution.id})`,
        `DEFAULT_ORDER_EMPTY(${zeroQuantities.id},${scenario.distribution.id})`,
      ]);
      expect(coordinatorNotifications[0].htmlBody).toContain('Application des commandes par défaut');
      expect(coordinatorNotifications[0].htmlBody).toContain('sa commande par défaut est vide');
      expect(coordinatorNotifications[0].htmlBody).toContain("il n'y a pas de commande précédente à reproduire");
    });

    it('does not notify an empty default order when the catalog has no coordinator', async () => {
      const scenario = await createScenario({ withCoordinator: false });
      const subscription = await createSubscription(scenario, null);

      const summary = await defaultOrdersService.run(scenario.now);

      expect(summary).toMatchObject({ nothingOrdered: 1, errors: 0 });
      expect(await repo(NotificationMailEntity).count({ subject: `DEFAULT_ORDER_EMPTY(${subscription.id},${scenario.distribution.id})` })).toBe(0);
    });

    it('ignores the distributions closing in another hour and the catalogs without minimum', async () => {
      const scenario = await createScenario();
      const noMinimum = await createScenario({ distribMinOrdersTotal: 0 });
      const product = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, price: 1 });
      const otherProduct = await gens.genProduct({ catalogIdOrEntity: noMinimum.catalog, price: 1 });
      const subscription = await createSubscription(scenario, [{ productId: product.id, quantity: 1 }]);
      const noMinimumSubscription = await createSubscription(noMinimum, [{ productId: otherProduct.id, quantity: 1 }]);

      const summary = await defaultOrdersService.run(addHours(scenario.now, 1));
      expect(summary).toMatchObject({ distributions: 0 });
      await defaultOrdersService.run(noMinimum.now);

      expect(await findOrders(subscription, scenario.distribution)).toHaveLength(0);
      expect(await findOrders(noMinimumSubscription, noMinimum.distribution)).toHaveLength(0);
    });

    it('does not apply a default order twice', async () => {
      const scenario = await createScenario();
      const product = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, price: 2 });
      const subscription = await createSubscription(scenario, [{ productId: product.id, quantity: 3 }]);

      await defaultOrdersService.run(scenario.now);
      const secondSummary = await defaultOrdersService.run(scenario.now);

      expect(secondSummary).toMatchObject({ subscriptions: 0 });
      expect((await findOrders(subscription, scenario.distribution)).map((o) => o.quantity)).toEqual([3]);
    });

    it('rolls back a failing subscription only, logs the error and processes the next ones', async () => {
      const scenario = await createScenario();
      const bread = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, name: 'Pain', price: 3 });
      // a float quantity of a product sold by units can't be ordered
      const failing = await createSubscription(scenario, [
        { productId: bread.id, quantity: 1 },
        { productId: bread.id, quantity: 1.5 },
      ]);
      const next = await createSubscription(scenario, [{ productId: bread.id, quantity: 2 }]);

      const summary = await defaultOrdersService.run(scenario.now);

      expect(summary).toMatchObject({ subscriptions: 2, applied: 1, errors: 1 });
      expect(await findOrders(failing, scenario.distribution)).toHaveLength(0);
      expect(await findTotalOperation(failing)).toBeUndefined();
      expect(await findNotifications(failing.userId)).toHaveLength(0);
      expect((await findOrders(next, scenario.distribution)).map((o) => o.quantity)).toEqual([2]);

      const errors = await repo(ErrorEntity).find({ uid: failing.userId });
      expect(errors).toHaveLength(1);
      expect(errors[0].error).toContain(`souscription #${failing.id}, distribution #${scenario.distribution.id}`);
    });

    it('orders nothing when the vendor is disabled and notifies the coordinator once per distribution', async () => {
      const scenario = await createScenario();
      const product = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, price: 2 });
      const first = await createSubscription(scenario, [{ productId: product.id, quantity: 1 }]);
      const second = await createSubscription(scenario, [{ productId: product.id, quantity: 2 }]);
      await repo(VendorEntity).update(scenario.catalog.vendorId, { name: 'Ferme du Bourg', raw_disabled: 1 });

      const summary = await defaultOrdersService.run(scenario.now);

      expect(summary).toMatchObject({ subscriptions: 2, vendorDisabled: 2, errors: 0 });
      expect(await findOrders(first, scenario.distribution)).toHaveLength(0);
      expect(await findOrders(second, scenario.distribution)).toHaveLength(0);
      expect(await findNotifications(first.userId)).toHaveLength(0);
      const coordinatorNotifications = await findNotifications(scenario.coordinator.id);
      expect(coordinatorNotifications.map((n) => [n.digest, n.subject])).toEqual([
        [DigestType.COORDINATOR_HOURLY, `DEFAULT_ORDER_VENDOR_DISABLED(${scenario.distribution.id})`],
      ]);
      expect(coordinatorNotifications[0].htmlBody).toContain('Le producteur Ferme du Bourg est désactivé');
      const members = await Promise.all([first, second].map((subscription) => subscription.user));
      for (const member of members) {
        expect(coordinatorNotifications[0].htmlBody).toContain(`${member.lastName.toUpperCase()} ${member.firstName}`);
      }
    });

    it('orders a disabled product anyway and warns the coordinator', async () => {
      const scenario = await createScenario();
      const disabled = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, name: 'Courge', price: 4, active: false });
      const bread = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, name: 'Pain', price: 3 });
      const subscription = await createSubscription(scenario, [
        { productId: disabled.id, quantity: 2 },
        { productId: bread.id, quantity: 1 },
      ]);

      const summary = await defaultOrdersService.run(scenario.now);

      expect(summary).toMatchObject({ applied: 1, errors: 0 });
      expect((await findOrders(subscription, scenario.distribution)).map((o) => [o.productId, o.quantity])).toEqual([
        [disabled.id, 2],
        [bread.id, 1],
      ]);
      const [memberNotification] = await findNotifications(subscription.userId);
      expect(memberNotification.htmlBody).toContain('2 x Courge');
      const coordinatorNotifications = await findNotifications(scenario.coordinator.id);
      expect(coordinatorNotifications.map((n) => n.subject)).toEqual([
        `DEFAULT_ORDER_CHECK(${subscription.id},${scenario.distribution.id})`,
      ]);
      expect(coordinatorNotifications[0].htmlBody).toContain('Produits désactivés, commandés tout de même');
      expect(coordinatorNotifications[0].htmlBody).toContain('<li>Courge</li>');
      expect(coordinatorNotifications[0].htmlBody).not.toContain('faute de stock');
      expect(coordinatorNotifications[0].htmlBody).not.toContain('inférieure au minimum');
    });
  });

  describe('UserOrdersService.createSubscriptionOrder', () => {
    it('adds the quantity to a previous order of the product and checks the stock', async () => {
      const scenario = await createScenario();
      const product = await gens.genProduct({
        catalogIdOrEntity: scenario.catalog,
        name: 'Oeufs',
        price: 3,
        stock: 5,
        stockTracking: StockTracking.Global,
      });
      const subscription = await createSubscription(scenario, null);
      const userOrdersService = app.get(UserOrdersService);
      const input = { subscription, product, distribution: scenario.distribution, quantity: 2 };

      await userOrdersService.createSubscriptionOrder(input);
      const [cumulated] = await userOrdersService.createSubscriptionOrder({ ...input, quantity: 3 });

      expect(cumulated.quantity).toBe(5);
      expect((await findOrders(subscription, scenario.distribution)).map((o) => o.quantity)).toEqual([5]);
      await expect(userOrdersService.createSubscriptionOrder({ ...input, quantity: 1 })).rejects.toBeInstanceOf(
        InsufficientStockError,
      );
      // the failed order rolled back: the previous order is kept
      expect((await findOrders(subscription, scenario.distribution)).map((o) => o.quantity)).toEqual([5]);
    });

    it('rejects invalid quantities and products of another catalog', async () => {
      const scenario = await createScenario();
      const other = await createScenario();
      const product = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, price: 3 });
      const otherProduct = await gens.genProduct({ catalogIdOrEntity: other.catalog, price: 3 });
      const subscription = await createSubscription(scenario, null);
      const userOrdersService = app.get(UserOrdersService);
      const input = { subscription, product, distribution: scenario.distribution, quantity: 1 };

      await expect(userOrdersService.createSubscriptionOrder({ ...input, quantity: 0 })).rejects.toBeInstanceOf(
        OrderCreationError,
      );
      await expect(userOrdersService.createSubscriptionOrder({ ...input, quantity: 1.5 })).rejects.toBeInstanceOf(
        OrderCreationError,
      );
      await expect(
        userOrdersService.createSubscriptionOrder({ ...input, product: otherProduct }),
      ).rejects.toBeInstanceOf(OrderCreationError);
    });

    it('does not use an OPEN basket and numbers the new baskets of the multidistribution', async () => {
      const scenario = await createScenario();
      const userOrdersService = app.get(UserOrdersService);
      const member = await gens.genUser({});
      const otherMember = await gens.genUser({});
      const openBasket = await gens.genBasket({
        status: BasketStatus.OPEN,
        multiDistribIdOrEntity: scenario.distribution.multiDistribId,
        userIdOrEntity: member,
        num: 7,
        total: 0,
      });

      const basket = await userOrdersService.getOrCreateBasket(member.id, scenario.distribution.multiDistribId);
      const sameBasket = await userOrdersService.getOrCreateBasket(member.id, scenario.distribution.multiDistribId);
      const otherBasket = await userOrdersService.getOrCreateBasket(otherMember.id, scenario.distribution.multiDistribId);

      expect(basket.id).not.toBe(openBasket.id);
      expect(basket).toMatchObject({ status: BasketStatus.CONFIRMED, num: 8 });
      expect(sameBasket.id).toBe(basket.id);
      expect(otherBasket.num).toBe(9);
    });
  });

  describe('ProductStockService.getAvailableStock', () => {
    const createDistribution = (catalog: CatalogEntity, date: Date) =>
      gens.genDistribution({ catalogIdOrEntity: catalog, date, end: addHours(date, 2) });

    it('deducts every order for a global stock, only the distribution orders otherwise', async () => {
      const scenario = await createScenario();
      const otherDistribution = await createDistribution(scenario.catalog, addDays(scenario.distribution.raw_date, 7));
      const genProduct = (stockTracking: StockTracking) =>
        gens.genProduct({
          catalogIdOrEntity: scenario.catalog,
          price: 1,
          stock: 10,
          stockTracking,
          stockTrackingPerDistrib: StockTrackingPerDistribution.AlwaysTheSame,
        });
      const globalProduct = await genProduct(StockTracking.Global);
      const perDistributionProduct = await genProduct(StockTracking.PerDistribution);
      const untracked = await genProduct(StockTracking.Disabled);
      for (const product of [globalProduct, perDistributionProduct]) {
        await gens.genUserOrder({ quantity: 3, productPrice: 1, productIdOrEntity: product, distributionIdOrEntity: otherDistribution });
        await gens.genUserOrder({ quantity: 2, productPrice: 1, productIdOrEntity: product, distributionIdOrEntity: scenario.distribution });
      }
      const productStockService = app.get(ProductStockService);

      expect(await productStockService.getAvailableStock(globalProduct, scenario.distribution)).toBe(5);
      expect(await productStockService.getAvailableStock(perDistributionProduct, scenario.distribution)).toBe(8);
      expect(await productStockService.getAvailableStock(untracked, scenario.distribution)).toBeNull();
    });

    it('uses the stock periods and the intervals', async () => {
      const scenario = await createScenario();
      const first = scenario.distribution;
      const second = await createDistribution(scenario.catalog, addDays(first.raw_date, 7));
      const third = await createDistribution(scenario.catalog, addDays(first.raw_date, 14));
      const stockPeriodsRepo = repo(ProductDistributionStockEntity);
      const genProduct = (stockTrackingPerDistrib: StockTrackingPerDistribution) =>
        gens.genProduct({
          catalogIdOrEntity: scenario.catalog,
          price: 1,
          stock: 1,
          stockTracking: StockTracking.PerDistribution,
          stockTrackingPerDistrib,
        });
      const perPeriod = await genProduct(StockTrackingPerDistribution.PerPeriod);
      await stockPeriodsRepo.save(
        stockPeriodsRepo.create({
          productId: perPeriod.id,
          stockPerDistribution: 6,
          frequencyRatio: 1,
          startDistributionId: first.id,
          endDistributionId: second.id,
        }),
      );
      const intervals = await genProduct(StockTrackingPerDistribution.Intervals);
      await stockPeriodsRepo.save(
        stockPeriodsRepo.create({
          productId: intervals.id,
          stockPerDistribution: 4,
          frequencyRatio: 2,
          startDistributionId: first.id,
          endDistributionId: third.id,
        }),
      );
      const productStockService = app.get(ProductStockService);
      const stocks = async (product: ProductEntity) =>
        Promise.all([first, second, third].map((d) => productStockService.getAvailableStock(product, d)));

      expect(await stocks(perPeriod)).toEqual([6, 6, 0]);
      expect(await stocks(intervals)).toEqual([4, 0, 4]);
    });
  });

  describe('CsaSubscriptionsService.createOrUpdateTotalOperation', () => {
    it('creates the operation, then updates it when the total changes', async () => {
      const scenario = await createScenario();
      const product = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, price: 2.5 });
      const subscription = await createSubscription(scenario, null);
      const csaSubscriptionsService = app.get(CsaSubscriptionsService);
      const order = { quantity: 2, productPrice: 2.5, productIdOrEntity: product, distributionIdOrEntity: scenario.distribution };

      await gens.genUserOrder({ ...order, userIdOrEntity: subscription.userId, csaSubscriptionIdOrEntity: subscription });
      const created = await csaSubscriptionsService.createOrUpdateTotalOperation(subscription);
      expect(created).toMatchObject({ amount: -5, name: 'Total Commandes', groupId: scenario.group.id });

      await gens.genUserOrder({ ...order, userIdOrEntity: subscription.userId, csaSubscriptionIdOrEntity: subscription });
      const updated = await csaSubscriptionsService.createOrUpdateTotalOperation(subscription);
      expect(updated.id).toBe(created.id);
      expect(updated.amount).toBe(-10);
      expect(await repo(OperationEntity).count({ subscriptionId: subscription.id })).toBe(1);
    });
  });

  describe('POST /default-orders/run', () => {
    const post = (user: UserEntity | null, query = '') => {
      const call = request(app.getHttpServer()).post(`/default-orders/run${query}`);
      return user ? call.set('Cookie', `Authentication=${helper.signUser(user)};Refresh=blabla`) : call;
    };
    let runEndpointSetting: string | undefined;

    beforeEach(() => {
      runEndpointSetting = 'true';
      const configService = app.get(ConfigService);
      const get = configService.get.bind(configService);
      jest
        .spyOn(configService, 'get')
        .mockImplementation((key: string) => (key === DEFAULT_ORDERS_RUN_ENDPOINT ? runEndpointSetting : get(key)));
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('does not exist unless enabled by the environment', async () => {
      const superAdmin = await gens.genUser({ rights: [RightSite.SuperAdmin] });
      for (const setting of [undefined, '', 'false']) {
        runEndpointSetting = setting;
        expect((await post(superAdmin)).status).toBe(404);
        expect((await post(null)).status).toBe(404);
      }
    });

    it('is reserved to super admins', async () => {
      const member = await gens.genUser({});
      expect([401, 403]).toContain((await post(null)).status);
      expect((await post(member)).status).toBe(401);
    });

    it('runs the job with the simulated date', async () => {
      const scenario = await createScenario();
      const product = await gens.genProduct({ catalogIdOrEntity: scenario.catalog, price: 1 });
      const subscription = await createSubscription(scenario, [{ productId: product.id, quantity: 1 }]);
      const superAdmin = await gens.genUser({ rights: [RightSite.SuperAdmin] });

      const response = await post(superAdmin, `?now=${encodeURIComponent(scenario.now.toISOString())}`);

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ executed: true, distributions: 1, applied: 1 });
      expect(await findOrders(subscription, scenario.distribution)).toHaveLength(1);
      expect((await post(superAdmin, '?now=not-a-date')).status).toBe(400);
    });
  });
});
