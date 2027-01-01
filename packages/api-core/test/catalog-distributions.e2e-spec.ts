import { getRepositoryToken } from '@nestjs/typeorm';
import { addDays, addHours, startOfDay, subDays, subHours } from 'date-fns';
import { Repository } from 'typeorm';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { CsaSubscriptionEntity } from '../src/groups/entities/csa-subscription.entity';
import { UserGroupEntity } from '../src/groups/entities/user-group.entity';
import { GroupEntity } from '../src/groups/entities/group.entity';
import { OperationEntity } from '../src/payments/entities/operation.entity';
import { OperationType } from '../src/payments/OperationType';
import { DistributionEntity } from '../src/shop/entities/distribution.entity';
import { MultiDistribEntity } from '../src/shop/entities/multi-distrib.entity';
import { UserOrderEntity } from '../src/shop/entities/user-order.entity';
import { CatalogDistribution } from '../src/shop/types/catalog-distributions.type';
import { UserEntity } from '../src/users/models/user.entity';
import { CatalogType } from '../src/vendors/catalog.interface';
import { CatalogEntity } from '../src/vendors/entities/catalog.entity';
import { AccessContext, AccessProfile, describeAccess } from './access';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

const FIELDS = `catalogId vendorName isClassic hasCommittedDates catalogMinOrdersTotal hasSubscriptions alternatingSubscriptionsCount contact { name email }
  distributions { multiDistribId distributionId start end placeName ordersCount lock }`;
const QUERY = `query($catalogId: Int!) { catalogDistributions(catalogId: $catalogId) { ${FIELDS} } }`;
const UPDATE = `mutation($catalogId: Int!, $added: [Int!]!, $removed: [Int!]!) {
  updateCatalogDistributions(
    catalogId: $catalogId, addedMultiDistribIds: $added, removedMultiDistribIds: $removed
  ) { ${FIELDS} }
}`;
const MANAGERS: AccessProfile[] = ['manager', 'superAdmin'];

type CatalogProps = Parameters<DatasetGenerators['genCatalog']>[0];

describe('Distributions of a catalog (e2e)', () => {
  let helper: TestContextHelper;
  let generators: DatasetGenerators;
  let group: GroupEntity;
  let manager: UserEntity;

  const repository = <T>(entity: new () => T) =>
    helper.app.get<Repository<T>>(getRepositoryToken(entity));

  const noon = (days: number) => addHours(startOfDay(addDays(new Date(), days)), 12);

  const genMultiDistrib = (days: number, volunteerRolesIds?: number[]) =>
    generators.genMultiDistrib({
      groupIdOrEntity: group,
      placeIdOrEntity: group.placeId,
      distribStartDate: noon(days),
      orderStartDate: subDays(noon(days), 10),
      orderEndDate: subDays(noon(days), 2),
      volunteerRolesIds,
    });

  const genCatalog = (props: CatalogProps = {}) =>
    generators.genCatalog({ groupIdOrdEntity: group, ...props });

  const genParticipation = (catalog: CatalogEntity, multiDistrib: MultiDistribEntity) =>
    generators.genDistribution({
      catalogIdOrEntity: catalog,
      multiDistribIdOrEntity: multiDistrib,
      placeIdOrEntity: group.placeId,
      date: multiDistrib.raw_distribStartDate,
      end: multiDistrib.raw_distribEndDate,
    });

  const genOrder = async (catalog: CatalogEntity, distribution: DistributionEntity, quantity: number) => {
    const subscription = await generators.genCsaSubscription({ catalogIdOrEntity: catalog });
    const order = await generators.genUserOrder({
      quantity,
      productPrice: 10,
      distributionIdOrEntity: distribution,
      csaSubscriptionIdOrEntity: subscription,
    });
    return { subscription, order };
  };

  const getDates = async (catalog: CatalogEntity): Promise<CatalogDistribution[]> => {
    const { data, errors } = await helper
      .createApolloClient(manager)
      .query({ query: QUERY, variables: { catalogId: catalog.id } });
    expect(errors).toBeUndefined();
    return data.catalogDistributions.distributions;
  };

  const getLock = async (catalog: CatalogEntity, { id }: MultiDistribEntity) =>
    (await getDates(catalog)).find(({ multiDistribId }) => multiDistribId === id)?.lock;

  const update = (catalog: CatalogEntity, added: MultiDistribEntity[], removed: MultiDistribEntity[] = []) =>
    helper.createApolloClient(manager).mutate({
      mutation: UPDATE,
      variables: {
        catalogId: catalog.id,
        added: added.map(({ id }) => id),
        removed: removed.map(({ id }) => id),
      },
    });

  const findParticipations = (catalog: CatalogEntity) =>
    repository(DistributionEntity).find({ where: { catalogId: catalog.id }, order: { raw_date: 'ASC' } });

  const getRoleIds = async ({ id }: MultiDistribEntity) =>
    ((await repository(MultiDistribEntity).findOne(id)).volunteerRolesIds ?? []).map(Number);

  beforeAll(async () => {
    helper = await initTestApp();
    generators = await helper.getGenerators();
    manager = await generators.genUser({ rights: [] });
  });

  beforeEach(async () => {
    group = await generators.genGroup({});
    await generators.genUserGroup({
      userIdOrEntity: manager,
      groupIdOrEntity: group,
      rights: [{ right: 'ContractAdmin' }],
    });
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  describe('access', () => {
    let catalog: CatalogEntity;
    const variables = async (context: AccessContext) => {
      catalog = await context.generators.genCatalog({ groupIdOrdEntity: context.group });
      const multiDistrib = await context.generators.genMultiDistrib({ groupIdOrEntity: context.group });
      return { catalogId: catalog.id, added: [multiDistrib.id], removed: [] };
    };

    describeAccess('catalogDistributions', () => helper, {
      query: QUERY,
      variables: async (context) => ({ catalogId: (await variables(context)).catalogId }),
      managerRight: 'ContractAdmin',
      allowed: MANAGERS,
    });
    describeAccess('updateCatalogDistributions', () => helper, {
      query: UPDATE,
      variables,
      managerRight: 'ContractAdmin',
      allowed: MANAGERS,
      expectUnchanged: async () => expect(await findParticipations(catalog)).toHaveLength(0),
    });

    it('denies the manager of another catalog of the group', async () => {
      const [managed, other] = [await genCatalog(), await genCatalog()];
      const user = await generators.genUser({ rights: [] });
      await generators.genUserGroup({
        userIdOrEntity: user,
        groupIdOrEntity: group,
        rights: [{ right: 'ContractAdmin', params: [String(managed.id)] }],
      });
      const query = ({ id }: CatalogEntity) =>
        helper.createApolloClient(user).query({ query: QUERY, variables: { catalogId: id } });
      expect((await query(managed)).errors).toBeUndefined();
      expect((await query(other)).errors[0].message).toMatch(/not allowed/);
    });
  });

  describe('dates', () => {
    it('gives the dates of the group during the catalog, and the other participations', async () => {
      const catalog = await genCatalog({ startDate: noon(-5), endDate: noon(20) });
      const [before, participation, last, after] = [
        await genMultiDistrib(-10),
        await genMultiDistrib(-8),
        await genMultiDistrib(20),
        await genMultiDistrib(21),
      ];
      await genParticipation(catalog, participation);
      const ids = (await getDates(catalog)).map(({ multiDistribId }) => multiDistribId);
      expect(ids).toEqual([participation.id, last.id]);
      expect(ids).not.toContain(before.id);
      expect(ids).not.toContain(after.id);
    });

    it('starts from the first distribution of the catalog', async () => {
      const catalog = await genCatalog();
      const [, first, next] = [await genMultiDistrib(5), await genMultiDistrib(10), await genMultiDistrib(15)];
      await repository(CatalogEntity).update(catalog.id, { firstDistribId: first.id });
      expect((await getDates(catalog)).map(({ multiDistribId }) => multiDistribId)).toEqual([first.id, next.id]);
    });
  });

  describe('changes', () => {
    it('adds and removes participations, with the volunteer roles of the catalog', async () => {
      const catalog = await genCatalog();
      const role = await generators.genVolunteerRole({ groupIdOrEntity: group, catalogIdOrEntity: catalog });
      const general = await generators.genVolunteerRole({ groupIdOrEntity: group });
      const [removed, added] = [
        await genMultiDistrib(5, [general.id, role.id]),
        await genMultiDistrib(12, [general.id]),
      ];
      await genParticipation(catalog, removed);

      const { data, errors } = await update(catalog, [added], [removed]);
      expect(errors).toBeUndefined();
      const [first, second] = data.updateCatalogDistributions.distributions;
      expect(first.distributionId).toBeNull();
      expect(second.distributionId).toEqual(expect.any(Number));

      const participations = await findParticipations(catalog);
      expect(participations).toHaveLength(1);
      expect(participations[0]).toMatchObject({
        multiDistribId: added.id,
        placeId: added.placeId,
        quantities: 1,
        raw_date: added.raw_distribStartDate,
        raw_end: added.raw_distribEndDate,
        raw_orderStartDate: added.raw_orderStartDate,
        raw_orderEndDate: added.raw_orderEndDate,
      });
      expect(await getRoleIds(added)).toEqual([general.id, role.id]);
      expect(await getRoleIds(removed)).toEqual([general.id]);
    });

    it('applies the order delays of the catalog', async () => {
      const catalog = await genCatalog({ orderStartDaysBeforeDistrib: 1, orderEndHoursBeforeDistrib: 5 });
      const multiDistrib = await genMultiDistrib(12);
      await update(catalog, [multiDistrib]);
      const [{ orderStartDate, orderEndDate }] = await findParticipations(catalog);
      expect(orderStartDate).toEqual(subHours(multiDistrib.distribStartDate, 24));
      expect(orderEndDate).toEqual(subHours(multiDistrib.distribStartDate, 5));
    });

    it('leaves a participation already saved as is', async () => {
      const catalog = await genCatalog();
      const multiDistrib = await genMultiDistrib(5);
      const { id } = await genParticipation(catalog, multiDistrib);
      expect((await update(catalog, [multiDistrib])).errors).toBeUndefined();
      expect((await findParticipations(catalog)).map((d) => d.id)).toEqual([id]);
    });

    it('participates only once when saved twice at the same time', async () => {
      const catalog = await genCatalog();
      const multiDistrib = await genMultiDistrib(5);
      await Promise.all([update(catalog, [multiDistrib]), update(catalog, [multiDistrib])]);
      expect(await findParticipations(catalog)).toHaveLength(1);
    });

    it('refuses the distribution of another group', async () => {
      const catalog = await genCatalog();
      const other = await generators.genMultiDistrib({});
      const { errors } = await update(catalog, [other]);
      expect(errors[0].message).toBe('catalogDistributionsInvalid');
      expect(await findParticipations(catalog)).toHaveLength(0);
    });

    it('changes nothing when one of the dates is locked', async () => {
      const catalog = await genCatalog();
      const [ordered, added] = [await genMultiDistrib(-5), await genMultiDistrib(12)];
      await genOrder(catalog, await genParticipation(catalog, ordered), 1);
      const { errors } = await update(catalog, [added], [ordered]);
      expect(errors[0].message).toBe('catalogDistributionsLocked');
      expect((await findParticipations(catalog)).map((d) => d.multiDistribId)).toEqual([ordered.id]);
    });
  });

  describe('locks', () => {
    it('variable contract: a date is removed with its unpaid orders', async () => {
      const catalog = await genCatalog();
      const ordered = await genMultiDistrib(5);
      const { order } = await genOrder(catalog, await genParticipation(catalog, ordered), 1);
      expect(await getDates(catalog)).toMatchObject([{ lock: null, ordersCount: 1 }]);
      expect((await update(catalog, [], [ordered])).errors).toBeUndefined();
      expect(await repository(UserOrderEntity).findOne(order.id)).toBeUndefined();
    });

    it('variable contract: orders closed after the distribution', async () => {
      const catalog = await genCatalog();
      const multiDistrib = await genMultiDistrib(5);
      await repository(MultiDistribEntity).update(multiDistrib.id, { raw_orderEndDate: noon(6) });
      expect(await getLock(catalog, multiDistrib)).toBe('INVALID_ORDER_DATES');
    });

    it('variable contract with a minimum per distribution: no new date, and the paid dates', async () => {
      const catalog = await genCatalog({ distribMinOrdersTotal: 5 });
      const [ordered, empty] = [await genMultiDistrib(5), await genMultiDistrib(12)];
      const distribution = await genParticipation(catalog, ordered);
      await genParticipation(catalog, empty);
      const other = await genMultiDistrib(19);
      expect(await getLock(catalog, other)).toBeNull();
      const { subscription } = await genOrder(catalog, distribution, 1);
      expect(await getLock(catalog, other)).toBe('SUBSCRIPTIONS');
      expect(await getLock(catalog, empty)).toBeNull();
      await generators.genOperation({
        type: OperationType.Payment,
        amount: 10,
        csaSubscriptionIdOrEntity: subscription,
        groupIdOrEntity: group,
      });
      expect(await getLock(catalog, empty)).toBeNull();
      expect(await getLock(catalog, ordered)).toBe('REFUND');
      expect((await update(catalog, [], [empty])).errors).toBeUndefined();
    });

    it('variable contract with a minimum over its duration: reduced with the dates, unchanged by a new one', async () => {
      const catalog = await genCatalog();
      await repository(CatalogEntity).update(catalog.id, { catalogMinOrdersTotal: 90 });
      const dates = [await genMultiDistrib(5), await genMultiDistrib(12), await genMultiDistrib(19)];
      const other = await genMultiDistrib(26);
      expect(await getLock(catalog, other)).toBeNull();
      const subscription = await generators.genCsaSubscription({ catalogIdOrEntity: catalog });
      const distributions = [];
      for (const date of dates) {
        const distribution = await genParticipation(catalog, date);
        distributions.push(distribution);
        await generators.genUserOrder({
          quantity: 1,
          productPrice: 30,
          distributionIdOrEntity: distribution,
          csaSubscriptionIdOrEntity: subscription,
          userIdOrEntity: subscription.userId,
        });
      }
      await repository(CsaSubscriptionEntity).update(subscription.id, {
        absentDistribIds: `${distributions[0].id},${distributions[1].id}`,
      });
      expect(await getLock(catalog, other)).toBeNull();

      const { data, errors } = await update(catalog, [], [dates[0]]);
      expect(errors).toBeUndefined();
      expect(data.updateCatalogDistributions.catalogMinOrdersTotal).toBe(60);
      expect((await repository(CatalogEntity).findOne(catalog.id)).catalogMinOrdersTotal).toBe(60);
      expect((await repository(CsaSubscriptionEntity).findOne(subscription.id)).absentDistribIds).toBe(
        `${distributions[1].id}`,
      );
      // what the member owes
      const debt = { subscriptionId: subscription.id, type: OperationType.SubscriptionTotal };
      expect((await repository(OperationEntity).findOne(debt)).amount).toBe(-60);

      const { data: added } = await update(catalog, [other]);
      expect(added.updateCatalogDistributions.catalogMinOrdersTotal).toBe(60);
      expect((await repository(OperationEntity).findOne(debt)).amount).toBe(-60);
    });

    it('variable contract with a minimum over its duration: unchanged without subscription', async () => {
      const catalog = await genCatalog();
      await repository(CatalogEntity).update(catalog.id, { catalogMinOrdersTotal: 90 });
      const date = await genMultiDistrib(5);
      await genParticipation(catalog, date);
      await genParticipation(catalog, await genMultiDistrib(12));
      const { data } = await update(catalog, [], [date]);
      expect(data.updateCatalogDistributions.catalogMinOrdersTotal).toBe(90);
    });

    it('classic contract: subscriptions', async () => {
      const catalog = await genCatalog({ type: CatalogType.TYPE_CONSTORDERS });
      const [participation, other] = [await genMultiDistrib(5), await genMultiDistrib(12)];
      const distribution = await genParticipation(catalog, participation);
      expect(await getLock(catalog, other)).toBeNull();
      await genOrder(catalog, distribution, 1);
      expect(await getLock(catalog, other)).toBe('SUBSCRIPTIONS');
      // not paid yet
      expect(await getLock(catalog, participation)).toBeNull();
    });

    describe('classic contract with a subscription of 3 dates at 10 euros', () => {
      let catalog: CatalogEntity;
      let dates: MultiDistribEntity[];
      let subscription: CsaSubscriptionEntity;

      const pay = (amount: number, userId = subscription.userId) =>
        generators.genOperation({
          type: OperationType.Payment,
          amount,
          csaSubscriptionIdOrEntity: subscription,
          userIdOrEntity: userId,
          groupIdOrEntity: group,
        });
      const getLocks = async () => (await getDates(catalog)).map(({ lock }) => lock);

      beforeEach(async () => {
        catalog = await genCatalog({ type: CatalogType.TYPE_CONSTORDERS });
        subscription = await generators.genCsaSubscription({ catalogIdOrEntity: catalog });
        dates = [await genMultiDistrib(5), await genMultiDistrib(12), await genMultiDistrib(19)];
        for (const date of dates) {
          await generators.genUserOrder({
            quantity: 1,
            productPrice: 10,
            distributionIdOrEntity: await genParticipation(catalog, date),
            csaSubscriptionIdOrEntity: subscription,
            userIdOrEntity: subscription.userId,
          });
        }
      });

      it('removes a date and its orders up to the amount still due', async () => {
        await pay(20);
        expect(await getLocks()).toEqual([null, null, null]);
        expect((await update(catalog, [], [dates[0]])).errors).toBeUndefined();
        expect(await repository(UserOrderEntity).count({ subscriptionId: subscription.id })).toBe(2);
        // now fully paid
        expect(await getLocks()).toEqual(['SUBSCRIPTIONS', 'REFUND', 'REFUND']);
      });

      it('locks the dates that cost more than the amount still due', async () => {
        await pay(20.01);
        expect(await getLocks()).toEqual(['REFUND', 'REFUND', 'REFUND']);
        expect((await update(catalog, [], [dates[0]])).errors[0].message).toBe('catalogDistributionsLocked');
      });

      it('refuses dates that cost too much together, and changes nothing', async () => {
        await pay(15);
        expect(await getLocks()).toEqual([null, null, null]);
        const { errors } = await update(catalog, [], [dates[0], dates[1]]);
        expect(errors[0].message).toBe('catalogDistributionsRefund');
        expect(await findParticipations(catalog)).toHaveLength(3);
        expect(await repository(UserOrderEntity).count({ subscriptionId: subscription.id })).toBe(3);
      });

      it('refuses when one of the members sharing the subscription would have paid too much', async () => {
        const second = await generators.genUser({ rights: [] });
        await repository(CsaSubscriptionEntity).update(subscription.id, { userId2: second.id, splitPayments: true });
        await repository(UserOrderEntity).update({ subscriptionId: subscription.id }, { userId2: second.id });
        const { data } = await helper
          .createApolloClient(manager)
          .query({ query: QUERY, variables: { catalogId: catalog.id } });
        expect(data.catalogDistributions.alternatingSubscriptionsCount).toBe(1);
        // the second member has every other date, and has paid the only one
        await pay(10, second.id);
        // the subscription would be settled, but the second member would have no date left
        const { errors } = await update(catalog, [], [dates[1], dates[2]]);
        expect(errors[0].message).toBe('catalogDistributionsRefund');
        expect(await findParticipations(catalog)).toHaveLength(3);
        // their turn stays the same without the last date
        expect((await update(catalog, [], [dates[2]])).errors).toBeUndefined();
      });
    });

    describe('what the members owe after the last of 4 dates (10, 20, 30 and 40 euros) is removed', () => {
      interface Case {
        name: string;
        split?: boolean;
        inverted?: boolean;
        /** Index of a date whose turn is inverted */
        invertedDate?: number;
        /** Index of the date without the members, nor any order */
        absence?: number;
        /** What the holder and the second member owe before, then after */
        former: [number, number];
        expected: [number, number];
      }
      const CASES: Case[] = [
        { name: 'alternating, paid by the holder', former: [100, 0], expected: [60, 0] },
        { name: 'alternating, shared payments', split: true, former: [40, 60], expected: [40, 20] },
        { name: 'alternating, shared payments, inverted', split: true, inverted: true, former: [60, 40], expected: [20, 40] },
        { name: 'turn of the first date inverted by a postponement', split: true, invertedDate: 0, former: [30, 70], expected: [30, 30] },
        { name: 'absent on the removed date', split: true, absence: 3, former: [40, 20], expected: [40, 20] },
        { name: 'absent on another date', split: true, absence: 0, former: [30, 60], expected: [30, 20] },
        { name: 'absent on the removed date, paid by the holder', absence: 3, former: [60, 0], expected: [60, 0] },
      ];

      const genCase = async ({ split = false, inverted = false, invertedDate, absence, former }: Case) => {
        const catalog = await genCatalog({ type: CatalogType.TYPE_CONSTORDERS });
        const [holder, second] = [await generators.genUser({ rights: [] }), await generators.genUser({ rights: [] })];
        for (const user of [holder, second]) {
          await generators.genUserGroup({ userIdOrEntity: user, groupIdOrEntity: group, rights: [] });
        }
        const subscription = await generators.genCsaSubscription({ catalogIdOrEntity: catalog, userIdOrEntity: holder });
        const dates = [];
        const distributionIds = [];
        for (const [index, days] of [5, 12, 19, 26].entries()) {
          const date = await genMultiDistrib(days);
          const distribution = await genParticipation(catalog, date);
          dates.push(date);
          distributionIds.push(distribution.id);
          if (index === invertedDate) await repository(DistributionEntity).update(distribution.id, { invertTurns: true });
          if (index === absence) continue;
          const order = await generators.genUserOrder({
            quantity: 1,
            productPrice: (index + 1) * 10,
            distributionIdOrEntity: distribution,
            csaSubscriptionIdOrEntity: subscription,
            userIdOrEntity: holder,
          });
          await repository(UserOrderEntity).update(order.id, { userId2: second.id, flags: inverted ? 1 : 0 });
        }
        await repository(CsaSubscriptionEntity).update(subscription.id, {
          userId2: second.id,
          splitPayments: split,
          absentDistribIds: absence === undefined ? null : `${distributionIds[absence]}`,
        });
        for (const [index, user] of (split ? [holder, second] : [holder]).entries()) {
          await repository(UserGroupEntity).update({ userId: user.id, groupId: group.id }, { balance: -former[index] });
          await generators.genOperation({
            type: OperationType.SubscriptionTotal,
            amount: -former[index],
            csaSubscriptionIdOrEntity: subscription,
            userIdOrEntity: user,
            groupIdOrEntity: group,
          });
        }
        return { catalog, subscription, dates, members: [holder, second] };
      };

      it.each(CASES)('$name', async (values) => {
        const { catalog, subscription, dates, members } = await genCase(values);
        expect((await update(catalog, [], [dates[3]])).errors).toBeUndefined();

        for (const [index, { id: userId }] of members.entries()) {
          const debt = await repository(OperationEntity).findOne({
            userId,
            subscriptionId: subscription.id,
            type: OperationType.SubscriptionTotal,
          });
          const { balance } = await repository(UserGroupEntity).findOne({ userId, groupId: group.id });
          expect([Math.abs(debt?.amount ?? 0), Math.abs(balance)]).toEqual([
            values.expected[index],
            values.expected[index],
          ]);
        }
        const { absentDistribIds } = await repository(CsaSubscriptionEntity).findOne(subscription.id);
        expect(absentDistribIds !== null).toBe(values.absence === 0);
      });

      it('refuses when a member would have a positive balance, even if the other one still owes money', async () => {
        const { catalog, subscription, dates, members } = await genCase(CASES[1]);
        // the second member owes 60 euros before, 20 after
        await generators.genOperation({
          type: OperationType.Payment,
          amount: 40,
          csaSubscriptionIdOrEntity: subscription,
          userIdOrEntity: members[1],
          groupIdOrEntity: group,
        });
        const { errors } = await update(catalog, [], [dates[3]]);
        expect(errors[0].message).toBe('catalogDistributionsRefund');
        expect(await findParticipations(catalog)).toHaveLength(4);
      });

      it('refuses when the turns of the next dates would be swapped, whoever pays', async () => {
        for (const values of [CASES[0], CASES[1]]) {
          const { catalog, dates } = await genCase(values);
          for (const removed of [[dates[0]], [dates[1], dates[3]]]) {
            expect((await update(catalog, [], removed)).errors[0].message).toBe('catalogDistributionsTurns');
          }
          expect(await findParticipations(catalog)).toHaveLength(4);
          expect((await update(catalog, [], [dates[2], dates[3]])).errors).toBeUndefined();
          expect(await findParticipations(catalog)).toHaveLength(2);
        }
      });
    });

    it('past date: never removed, whatever the contract', async () => {
      for (const type of [CatalogType.TYPE_CONSTORDERS, CatalogType.TYPE_VARORDER]) {
        const catalog = await genCatalog({ type });
        const [past, next] = [await genMultiDistrib(-5), await genMultiDistrib(5)];
        await genParticipation(catalog, past);
        await genParticipation(catalog, next);
        expect(await getLock(catalog, past)).toBe('PAST');
        expect(await getLock(catalog, next)).toBeNull();
        expect((await update(catalog, [], [past])).errors[0].message).toBe('catalogDistributionsLocked');
      }
    });
  });
});
