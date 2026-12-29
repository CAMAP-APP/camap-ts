import { getRepositoryToken } from '@nestjs/typeorm';
import { addMonths, subMonths } from 'date-fns';
import { gql } from 'graphql-tag';
import { Repository } from 'typeorm';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { CsaSubscriptionEntity } from '../src/groups/entities/csa-subscription.entity';
import { UserGroupEntity } from '../src/groups/entities/user-group.entity';
import { UserRight } from '../src/groups/services/user-groups.service';
import { OperationEntity } from '../src/payments/entities/operation.entity';
import { OperationType } from '../src/payments/OperationType';
import { BalancesCheckService } from '../src/payments/services/balances-check.service';
import { UserEntity } from '../src/users/models/user.entity';
import { CatalogEntity } from '../src/vendors/entities/catalog.entity';
import { closeTestApp, createApolloClient, initTestApp, TestContextHelper } from './utils';

const FORM = gql`
  query massPaymentsForm($catalogId: Int!) {
    massPaymentsForm(catalogId: $catalogId) {
      paymentTypes
      subscriptions { subscriptionId userId isSplit user { lastName } user2 { lastName } startDate endDate balance }
    }
  }
`;

const RECORD = gql`
  mutation recordMassPayments($catalogId: Int!, $input: MassPaymentsInput!) {
    recordMassPayments(catalogId: $catalogId, input: $input)
  }
`;

const BALANCES = gql`
  query memberBalances($groupId: Int!) {
    memberBalances(groupId: $groupId) { userId lastName balance }
  }
`;

describe('Balances (e2e)', () => {
  let testHelper: TestContextHelper;
  let generators: DatasetGenerators;
  let userGroupsRepo: Repository<UserGroupEntity>;
  let operationsRepo: Repository<OperationEntity>;
  let balancesCheckService: BalancesCheckService;

  beforeAll(async () => {
    testHelper = await initTestApp();
    generators = await testHelper.getGenerators();
    userGroupsRepo = testHelper.moduleFixture.get(getRepositoryToken(UserGroupEntity));
    operationsRepo = testHelper.moduleFixture.get(getRepositoryToken(OperationEntity));
    balancesCheckService = testHelper.moduleFixture.get(BalancesCheckService);
  });

  afterAll(async () => {
    await closeTestApp(testHelper);
  });

  const getStoredBalance = async (user: UserEntity, groupId: number) =>
    (await userGroupsRepo.findOne({ userId: user.id, groupId })).balance;

  const record = async (user: UserEntity, catalogId: number, payments: Record<string, unknown>[]) => {
    const { mutate } = createApolloClient(testHelper, user);
    return mutate({ mutation: RECORD, variables: { catalogId, input: { payments } } });
  };

  /** Two members with a 30 euros order each, whose total operation is recorded; a coordinator and a members manager */
  const genData = async ({ catalogEndDate = addMonths(new Date(), 6) } = {}) => {
    const { genGroup, genUser, genUserGroup, genCatalog, genProduct } = generators;
    const group = await genGroup({});
    const catalog = await genCatalog({
      groupIdOrdEntity: group,
      startDate: subMonths(new Date(), 6),
      endDate: catalogEndDate,
    });
    const product = await genProduct({ catalogIdOrEntity: catalog, price: 10 });
    const [zoe, adam, coordinator, membersManager] = [
      await genUser({ lastName: 'Zola' }),
      await genUser({ lastName: 'adam' }),
      await genUser({ lastName: 'Coordinator' }),
      await genUser({ lastName: 'Manager' }),
    ];
    for (const user of [zoe, adam]) await genUserGroup({ userIdOrEntity: user, groupIdOrEntity: group });
    await genUserGroup({
      userIdOrEntity: coordinator,
      groupIdOrEntity: group,
      rights: [{ right: UserRight.catalogAdmin, params: [catalog.id.toString()] }],
    });
    await genUserGroup({
      userIdOrEntity: membersManager,
      groupIdOrEntity: group,
      rights: [{ right: UserRight.members, params: null }],
    });

    const subscribe = async (user: UserEntity): Promise<CsaSubscriptionEntity> => {
      const subscription = await generators.genCsaSubscription({ catalogIdOrEntity: catalog, userIdOrEntity: user });
      await generators.genUserOrder({
        quantity: 3,
        productPrice: 10,
        productIdOrEntity: product,
        userIdOrEntity: user,
        csaSubscriptionIdOrEntity: subscription,
      });
      await generators.genOperation({
        amount: -30,
        type: OperationType.SubscriptionTotal,
        csaSubscriptionIdOrEntity: subscription,
        userIdOrEntity: user,
        groupIdOrEntity: group,
      });
      return subscription;
    };
    return {
      group,
      catalog,
      zoe,
      adam,
      coordinator,
      membersManager,
      zoeSubscription: await subscribe(zoe),
      adamSubscription: await subscribe(adam),
    };
  };

  describe('mass payments', () => {
    it('lists the subscriptions by member name, with their balance', async () => {
      const { catalog, coordinator, zoeSubscription, adamSubscription } = await genData();
      const { query } = createApolloClient(testHelper, coordinator);

      const { data, errors } = await query({ query: FORM, variables: { catalogId: catalog.id } });

      expect(errors).toBeUndefined();
      expect(data.massPaymentsForm.paymentTypes).toEqual(['cash', 'check', 'transfer', 'cardTerminal']);
      expect(data.massPaymentsForm.subscriptions).toMatchObject([
        { subscriptionId: adamSubscription.id, userId: adamSubscription.userId, isSplit: false, user: { lastName: 'adam' }, user2: null, balance: -30 },
        { subscriptionId: zoeSubscription.id, userId: zoeSubscription.userId, isSplit: false, user: { lastName: 'Zola' }, user2: null, balance: -30 },
      ]);
    });

    it('links the payments to their subscription and updates the balances', async () => {
      const { group, catalog, coordinator, zoe, adam, zoeSubscription, adamSubscription } = await genData();

      const { data, errors } = await record(coordinator, catalog.id, [
        { subscriptionId: zoeSubscription.id, userId: zoeSubscription.userId, amount: 30, type: 'check', label: 'Chèque 123' },
        { subscriptionId: adamSubscription.id, userId: adamSubscription.userId, amount: 12.35, type: 'cardTerminal', label: '' },
      ]);

      expect(errors).toBeUndefined();
      expect(data.recordMassPayments).toBe(2);
      expect(await getStoredBalance(zoe, group.id)).toBe(0);
      expect(await getStoredBalance(adam, group.id)).toBe(-17.65);
      const payments = await operationsRepo.find({ where: { groupId: group.id, type: OperationType.Payment }, order: { id: 'ASC' } });
      expect(payments).toMatchObject([
        { subscriptionId: zoeSubscription.id, userId: zoe.id, name: 'Chèque 123', amount: 30, raw_data: '{"type":"check"}' },
        { subscriptionId: adamSubscription.id, userId: adam.id, amount: 12.35, raw_data: '{"type":"card-terminal"}' },
      ]);
      expect(payments.every(({ pending }) => !pending)).toBe(true);
    });

    it('records nothing if a subscription belongs to another catalog', async () => {
      const { group, catalog, coordinator, zoeSubscription } = await genData();
      const other = await genData();

      const { errors } = await record(coordinator, catalog.id, [
        { subscriptionId: zoeSubscription.id, userId: zoeSubscription.userId, amount: 30, type: 'check', label: '' },
        { subscriptionId: other.zoeSubscription.id, userId: other.zoeSubscription.userId, amount: 30, type: 'check', label: '' },
      ]);

      expect(errors).toHaveLength(1);
      expect(await operationsRepo.count({ groupId: group.id, type: OperationType.Payment })).toBe(0);
    });

    it('records nothing for a member who does not pay the subscription', async () => {
      const { group, catalog, coordinator, adam, zoeSubscription } = await genData();

      const { errors } = await record(coordinator, catalog.id, [
        { subscriptionId: zoeSubscription.id, userId: adam.id, amount: 30, type: 'check', label: '' },
      ]);

      expect(errors).toHaveLength(1);
      expect(await operationsRepo.count({ groupId: group.id, type: OperationType.Payment })).toBe(0);
    });

    it.each([
      ['a zero amount', { amount: 0 }],
      ['more than 2 decimals', { amount: 1.234 }],
      ['a virtual payment type', { type: 'onthespot' }],
      ['a label too long', { label: 'a'.repeat(129) }],
    ])('refuses %s', async (_label, change) => {
      const { group, catalog, coordinator, zoeSubscription } = await genData();

      const { errors } = await record(coordinator, catalog.id, [
        { subscriptionId: zoeSubscription.id, userId: zoeSubscription.userId, amount: 30, type: 'check', label: '', ...change },
      ]);

      expect(errors).toHaveLength(1);
      expect(await operationsRepo.count({ groupId: group.id, type: OperationType.Payment })).toBe(0);
    });

    it('is reserved to the managers of the catalog', async () => {
      const { group, catalog, zoe, membersManager, zoeSubscription } = await genData();
      const other = await genData();

      for (const user of [zoe, membersManager, other.coordinator, undefined]) {
        const { errors } = await record(user, catalog.id, [
          { subscriptionId: zoeSubscription.id, userId: zoeSubscription.userId, amount: 30, type: 'check', label: '' },
        ]);
        expect(errors).toHaveLength(1);
        const { query } = createApolloClient(testHelper, user);
        expect((await query({ query: FORM, variables: { catalogId: catalog.id } })).errors).toHaveLength(1);
      }
      expect(await operationsRepo.count({ groupId: group.id, type: OperationType.Payment })).toBe(0);
    });
  });

  describe('member balances', () => {
    it('are computed from the orders and the payments, not from the stored balance', async () => {
      const { group, zoe, adam, coordinator, membersManager, zoeSubscription } = await genData();
      await userGroupsRepo.update({ userId: zoe.id, groupId: group.id }, { balance: 999 });
      await generators.genOperation({
        amount: 50,
        type: OperationType.Payment,
        csaSubscriptionIdOrEntity: zoeSubscription,
        userIdOrEntity: zoe,
        groupIdOrEntity: group,
      });
      const { query } = createApolloClient(testHelper, membersManager);

      const { data, errors } = await query({ query: BALANCES, variables: { groupId: group.id } });

      expect(errors).toBeUndefined();
      // the generator also adds another member to the group
      const userIds = [zoe, adam, coordinator, membersManager].map(({ id }) => id);
      const balances = data.memberBalances.filter(({ userId }) => userIds.includes(userId));
      expect(balances).toEqual([
        { userId: adam.id, lastName: 'adam', balance: -30 },
        { userId: coordinator.id, lastName: 'Coordinator', balance: 0 },
        { userId: membersManager.id, lastName: 'Manager', balance: 0 },
        { userId: zoe.id, lastName: 'Zola', balance: 20 },
      ]);
    });

    it('are reserved to the managers of the members', async () => {
      const { group, zoe, coordinator } = await genData();
      const other = await genData();

      for (const user of [zoe, coordinator, other.membersManager, undefined]) {
        const { query } = createApolloClient(testHelper, user);
        expect((await query({ query: BALANCES, variables: { groupId: group.id } })).errors).toHaveLength(1);
      }
    });
  });

  describe('nightly check', () => {
    const findTotal = (subscription: CsaSubscriptionEntity) =>
      operationsRepo.findOne({ subscriptionId: subscription.id, type: OperationType.SubscriptionTotal });

    it('fixes the wrong totals and balances, then has nothing left to do', async () => {
      await balancesCheckService.run(new Date());
      const { group, zoe, adam, zoeSubscription, adamSubscription } = await genData();
      // zoe: wrong total; adam: total never recorded
      await operationsRepo.update({ subscriptionId: zoeSubscription.id }, { amount: -10 });
      await operationsRepo.delete({ subscriptionId: adamSubscription.id });
      await userGroupsRepo.update({ groupId: group.id, userId: zoe.id }, { balance: -10 });

      const summary = await balancesCheckService.run(new Date());

      expect(summary).toMatchObject({ totals: 2, errors: 0 });
      expect((await findTotal(zoeSubscription)).amount).toBe(-30);
      expect((await findTotal(adamSubscription)).amount).toBe(-30);
      expect(await getStoredBalance(zoe, group.id)).toBe(-30);
      expect(await getStoredBalance(adam, group.id)).toBe(-30);
      expect(await balancesCheckService.run(new Date())).toEqual({ totals: 0, balances: 0, errors: 0 });
    });

    it('fixes the balance of a payment that was not counted', async () => {
      const { group, zoe, zoeSubscription } = await genData();
      await balancesCheckService.run(new Date());
      await generators.genOperation({
        amount: 30,
        type: OperationType.Payment,
        csaSubscriptionIdOrEntity: zoeSubscription,
        userIdOrEntity: zoe,
        groupIdOrEntity: group,
      });

      expect(await balancesCheckService.run(new Date())).toEqual({ totals: 0, balances: 1, errors: 0 });
      expect(await getStoredBalance(zoe, group.id)).toBe(0);
    });

    it('leaves the totals of the ended catalogs, but counts their orders in the balance', async () => {
      const { group, zoe, zoeSubscription } = await genData({ catalogEndDate: subMonths(new Date(), 1) });
      await operationsRepo.update({ subscriptionId: zoeSubscription.id }, { amount: -10 });

      const summary = await balancesCheckService.run(new Date());

      expect(summary.totals).toBe(0);
      expect((await findTotal(zoeSubscription)).amount).toBe(-10);
      expect(await getStoredBalance(zoe, group.id)).toBe(-30);
    });

    it('leaves the closed accounts out of the balance: 180 days after the end, or as chosen by the group', async () => {
      const catalogsRepo = testHelper.moduleFixture.get<Repository<CatalogEntity>>(getRepositoryToken(CatalogEntity));
      const getBalanceOnceChecked = async (endDate: Date, paymentsClosed: boolean | null) => {
        const { group, catalog, zoe } = await genData({ catalogEndDate: endDate });
        await catalogsRepo.update(catalog.id, { paymentsClosed });
        await userGroupsRepo.update({ groupId: group.id, userId: zoe.id }, { balance: 999 });
        await balancesCheckService.run(new Date());
        return getStoredBalance(zoe, group.id);
      };

      expect(await getBalanceOnceChecked(subMonths(new Date(), 5), null)).toBe(-30);
      expect(await getBalanceOnceChecked(subMonths(new Date(), 7), null)).toBe(0);
      expect(await getBalanceOnceChecked(subMonths(new Date(), 7), false)).toBe(-30);
      expect(await getBalanceOnceChecked(addMonths(new Date(), 5), true)).toBe(0);
    });
  });
});
