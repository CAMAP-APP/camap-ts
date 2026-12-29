import { getRepositoryToken } from '@nestjs/typeorm';
import { addDays, addMonths, subDays, subMonths } from 'date-fns';
import { gql } from 'graphql-tag';
import { Repository } from 'typeorm';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { CsaSubscriptionEntity } from '../src/groups/entities/csa-subscription.entity';
import { UserGroupEntity } from '../src/groups/entities/user-group.entity';
import { CsaSubscriptionsService } from '../src/groups/services/csa-subscriptions.service';
import { UserRight } from '../src/groups/services/user-groups.service';
import { OperationEntity } from '../src/payments/entities/operation.entity';
import { OperationType } from '../src/payments/OperationType';
import { BalancesCheckService } from '../src/payments/services/balances-check.service';
import { DistributionEntity } from '../src/shop/entities/distribution.entity';
import { UserOrderEntity } from '../src/shop/entities/user-order.entity';
import { UserEntity } from '../src/users/models/user.entity';
import { CatalogType } from '../src/vendors/catalog.interface';
import { closeTestApp, createApolloClient, initTestApp, TestContextHelper } from './utils';

const PAYMENTS = gql`
  query subscriptionPayments($subscriptionId: Int!) {
    subscriptionPayments(subscriptionId: $subscriptionId) {
      isSplit
      shares { userId ordersTotal balance payments { amount type } }
    }
  }
`;

const TRANSFERS = gql`
  query transfers($subscriptionId: Int!) {
    subscriptionPayments(subscriptionId: $subscriptionId) { shares { userId canTransferBalance } }
  }
`;

const MY_CONTRACTS = gql`
  query myContracts($groupId: Int!) {
    myContracts(groupId: $groupId) { contracts { id isSplit balance } }
  }
`;

const ENDED_CONTRACTS = gql`
  query endedContracts($groupId: Int!, $userId: Int!) {
    endedContracts(groupId: $groupId, userId: $userId, page: 0) { contracts { id isSplit balance } }
  }
`;

const UNSETTLED_CATALOGS = gql`
  query unsettledCatalogs($groupId: Int!) {
    unsettledCatalogs(groupId: $groupId) {
      balance
      subscriptions { userId user { lastName } user2 { lastName } balance }
    }
  }
`;

const FORM = gql`
  query massPaymentsForm($catalogId: Int!) {
    massPaymentsForm(catalogId: $catalogId) {
      subscriptions { subscriptionId userId isSplit user { lastName } user2 { lastName } balance }
    }
  }
`;

const RECORD = gql`
  mutation recordMassPayments($catalogId: Int!, $input: MassPaymentsInput!) {
    recordMassPayments(catalogId: $catalogId, input: $input)
  }
`;

const INVERTED = 1;
const now = new Date();

describe('Subscription shares (e2e)', () => {
  let testHelper: TestContextHelper;
  let generators: DatasetGenerators;
  let subscriptionsRepo: Repository<CsaSubscriptionEntity>;
  let ordersRepo: Repository<UserOrderEntity>;
  let operationsRepo: Repository<OperationEntity>;
  let distributionsRepo: Repository<DistributionEntity>;
  let userGroupsRepo: Repository<UserGroupEntity>;
  let csaSubscriptionsService: CsaSubscriptionsService;
  let balancesCheckService: BalancesCheckService;

  beforeAll(async () => {
    testHelper = await initTestApp();
    generators = await testHelper.getGenerators();
    subscriptionsRepo = testHelper.app.get(getRepositoryToken(CsaSubscriptionEntity));
    ordersRepo = testHelper.app.get(getRepositoryToken(UserOrderEntity));
    operationsRepo = testHelper.app.get(getRepositoryToken(OperationEntity));
    distributionsRepo = testHelper.app.get(getRepositoryToken(DistributionEntity));
    userGroupsRepo = testHelper.app.get(getRepositoryToken(UserGroupEntity));
    csaSubscriptionsService = testHelper.app.get(CsaSubscriptionsService);
    balancesCheckService = testHelper.app.get(BalancesCheckService);
  });

  afterAll(async () => {
    await closeTestApp(testHelper);
  });

  /**
   * Zoé et Adam alternent un panier à 10 € sur 5 distributions, avec une absence à la 5e (tour de Zoé),
   * et des œufs à 3 € dont l'alternance est inversée : Zoé doit 2 x 10 + 2 x 3 = 26 €, Adam 2 x 10 + 2 x 3 = 26 €.
   * Le pain à 4 €, à la 2e distribution seulement, revient à Adam : 30 €.
   */
  const genData = async ({ splitPayments = true, endDate = addMonths(now, 6) } = {}) => {
    const group = await generators.genGroup({});
    const catalog = await generators.genCatalog({
      groupIdOrdEntity: group,
      startDate: subMonths(now, 6),
      endDate,
      type: CatalogType.TYPE_CONSTORDERS,
    });
    const genMember = async (lastName: string, rights?: { right: string; params: string[] | null }[]) => {
      const user = await generators.genUser({ lastName });
      await generators.genUserGroup({ userIdOrEntity: user, groupIdOrEntity: group, rights });
      return user;
    };
    const zoe = await genMember('Zola');
    const adam = await genMember('Adam');
    const coordinator = await genMember('Coordinator', [
      { right: UserRight.catalogAdmin, params: [catalog.id.toString()] },
    ]);
    const { id } = await generators.genCsaSubscription({ catalogIdOrEntity: catalog, userIdOrEntity: zoe });
    await subscriptionsRepo.update(id, {
      startDate: catalog.startDate,
      endDate: catalog.endDate,
      userId2: adam.id,
      splitPayments,
    });
    const subscription = await subscriptionsRepo.findOne(id);

    const product = await generators.genProduct({ catalogIdOrEntity: catalog, price: 10 });
    const distributions: DistributionEntity[] = [];
    const order = async (distribution: DistributionEntity, quantity: number, productPrice: number, flags = 0) => {
      const userOrder = await generators.genUserOrder({
        quantity,
        productPrice,
        productIdOrEntity: product,
        distributionIdOrEntity: distribution,
        userIdOrEntity: zoe,
        csaSubscriptionIdOrEntity: subscription,
      });
      await ordersRepo.update(userOrder.id, { userId2: adam.id, flags });
    };
    for (let i = 0; i < 5; i++) {
      const date = addDays(subMonths(now, 5), i * 7);
      const distribution = await generators.genDistribution({ catalogIdOrEntity: catalog, date, end: date });
      distributions.push(distribution);
      const quantity = i === 4 ? 0 : 1;
      await order(distribution, quantity, 10);
      await order(distribution, quantity, 3, INVERTED);
    }
    await order(distributions[1], 1, 4);
    return { group, catalog, zoe, adam, coordinator, genMember, subscription, distributions };
  };

  const query = (user: UserEntity | undefined, document: typeof PAYMENTS, variables: Record<string, number>) =>
    createApolloClient(testHelper, user).query({ query: document, variables });

  const findTotals = async (subscriptionId: number) => {
    const operations = await operationsRepo.find({ subscriptionId, type: OperationType.SubscriptionTotal });
    return new Map(operations.map(({ userId, amount }) => [userId, amount]));
  };

  const getStoredBalance = async (user: UserEntity, groupId: number) =>
    (await userGroupsRepo.findOne({ userId: user.id, groupId })).balance;

  it('gives each member the total of the baskets they get', async () => {
    const { group, zoe, adam, subscription } = await genData();

    const holderOperation = await csaSubscriptionsService.createOrUpdateTotalOperation(subscription);

    expect(holderOperation).toMatchObject({ userId: zoe.id, amount: -26 });
    expect(await findTotals(subscription.id)).toEqual(new Map([[zoe.id, -26], [adam.id, -30]]));
    expect(await getStoredBalance(zoe, group.id)).toBe(-26);
    expect(await getStoredBalance(adam, group.id)).toBe(-30);
  });

  it('leaves the former subscriptions to their holder', async () => {
    const { group, zoe, adam, subscription } = await genData({ splitPayments: false });

    await csaSubscriptionsService.createOrUpdateTotalOperation(subscription);

    expect(await findTotals(subscription.id)).toEqual(new Map([[zoe.id, -56]]));
    const { data } = await query(adam, MY_CONTRACTS, { groupId: group.id });
    expect(data.myContracts.contracts).toMatchObject([{ id: subscription.id, isSplit: false, balance: -56 }]);
  });

  it('removes the total of a member who left the subscription', async () => {
    const { group, zoe, adam, genMember, subscription } = await genData();
    await csaSubscriptionsService.createOrUpdateTotalOperation(subscription);
    const lea = await genMember('Lea');
    await subscriptionsRepo.update(subscription.id, { userId2: lea.id });
    await ordersRepo.update({ subscriptionId: subscription.id }, { userId2: lea.id });

    await csaSubscriptionsService.createOrUpdateTotalOperation(await subscriptionsRepo.findOne(subscription.id));

    expect(await findTotals(subscription.id)).toEqual(new Map([[zoe.id, -26], [lea.id, -30]]));
    expect(await getStoredBalance(adam, group.id)).toBe(0);
    expect(await getStoredBalance(lea, group.id)).toBe(-30);
  });

  it('is fixed by the nightly check when a distribution has been moved', async () => {
    const { group, zoe, adam, subscription, distributions } = await genData();
    await csaSubscriptionsService.createOrUpdateTotalOperation(subscription);
    await balancesCheckService.run(new Date());
    // la 1re passe en dernier : l'ordre devient 2, 3, 4, 5, 1
    await distributionsRepo.update(distributions[0].id, { raw_date: subDays(now, 1) });

    expect(await balancesCheckService.run(new Date())).toMatchObject({ totals: 1, errors: 0 });

    // Zoé : paniers 2 et 4, pain, œufs de la 3 ; panier 1 et œufs : 5e position, encore pour Zoé (œufs pour Adam)
    expect(await findTotals(subscription.id)).toEqual(new Map([[zoe.id, -37], [adam.id, -19]]));
    expect(await getStoredBalance(adam, group.id)).toBe(-19);
    expect(await balancesCheckService.run(new Date())).toEqual({ totals: 0, balances: 0, errors: 0 });
  });

  it('records the payment of each member on their own share', async () => {
    const { group, catalog, zoe, adam, coordinator, subscription } = await genData();
    await csaSubscriptionsService.createOrUpdateTotalOperation(subscription);
    const row = { subscriptionId: subscription.id, isSplit: true };
    expect((await query(coordinator, FORM, { catalogId: catalog.id })).data.massPaymentsForm.subscriptions).toEqual([
      { ...row, userId: adam.id, user: { lastName: 'Adam' }, user2: { lastName: 'Zola' }, balance: -30 },
      { ...row, userId: zoe.id, user: { lastName: 'Zola' }, user2: { lastName: 'Adam' }, balance: -26 },
    ]);

    const payments = [{ subscriptionId: subscription.id, userId: adam.id, amount: 30, type: 'check', label: '' }];
    const { errors } = await createApolloClient(testHelper, coordinator).mutate({
      mutation: RECORD,
      variables: { catalogId: catalog.id, input: { payments } },
    });

    expect(errors).toBeUndefined();
    expect(await getStoredBalance(adam, group.id)).toBe(0);
    expect(await getStoredBalance(zoe, group.id)).toBe(-26);
    const zoeShare = { userId: zoe.id, ordersTotal: 26, balance: -26, payments: [] };
    const adamShare = { userId: adam.id, ordersTotal: 30, balance: 0, payments: [{ amount: 30, type: 'check' }] };
    const getPayments = async (user: UserEntity) =>
      (await query(user, PAYMENTS, { subscriptionId: subscription.id })).data.subscriptionPayments;
    expect(await getPayments(coordinator)).toEqual({ isSplit: true, shares: [zoeShare, adamShare] });
    // chaque membre ne voit que sa part
    expect(await getPayments(zoe)).toEqual({ isSplit: true, shares: [zoeShare] });
    expect(await getPayments(adam)).toEqual({ isSplit: true, shares: [adamShare] });
  });

  it('allows a transfer only to another running subscription of the same vendor, paid by the member', async () => {
    const { group, catalog, zoe, adam, coordinator, subscription } = await genData();
    const getUserIds = async () => {
      const { data } = await query(coordinator, TRANSFERS, { subscriptionId: subscription.id });
      return data.subscriptionPayments.shares.filter((s) => s.canTransferBalance).map((s) => s.userId);
    };
    const subscribe = async (vendorIdOrdEntity: number | undefined, endDate: Date) => {
      const other = await generators.genCatalog({ groupIdOrdEntity: group, vendorIdOrdEntity });
      return generators.genCsaSubscription({ catalogIdOrEntity: other, userIdOrEntity: zoe, endDate });
    };
    expect(await getUserIds()).toEqual([]);

    await subscribe(undefined, addMonths(now, 1));
    await subscribe(catalog.vendorId, subDays(now, 2));
    expect(await getUserIds()).toEqual([]);

    // le second membre ne paie que si les paiements sont partagés
    const { id } = await subscribe(catalog.vendorId, addMonths(now, 1));
    await subscriptionsRepo.update(id, { userId2: adam.id });
    expect(await getUserIds()).toEqual([zoe.id]);
    await subscriptionsRepo.update(id, { splitPayments: true });
    expect(await getUserIds()).toEqual([zoe.id, adam.id]);
  });

  it('refuses the payments of a subscription to the other users', async () => {
    const { subscription, genMember } = await genData();
    const other = await genData();

    for (const user of [await genMember('Lea'), other.coordinator, undefined]) {
      expect((await query(user, PAYMENTS, { subscriptionId: subscription.id })).errors).toHaveLength(1);
    }
  });

  it('shows each member their own share in their contracts, and the coordinator both of them', async () => {
    const { group, zoe, adam, coordinator, subscription } = await genData({ endDate: subDays(now, 5) });

    for (const [user, balance] of [[zoe, -26], [adam, -30]] as [UserEntity, number][]) {
      const { data } = await query(user, ENDED_CONTRACTS, { groupId: group.id, userId: user.id });
      expect(data.endedContracts.contracts).toEqual([{ id: subscription.id, isSplit: true, balance }]);
    }
    const { data } = await query(coordinator, UNSETTLED_CATALOGS, { groupId: group.id });
    expect(data.unsettledCatalogs).toEqual([
      {
        balance: -56,
        subscriptions: [
          { userId: adam.id, user: { lastName: 'Adam' }, user2: { lastName: 'Zola' }, balance: -30 },
          { userId: zoe.id, user: { lastName: 'Zola' }, user2: { lastName: 'Adam' }, balance: -26 },
        ],
      },
    ]);
  });
});
