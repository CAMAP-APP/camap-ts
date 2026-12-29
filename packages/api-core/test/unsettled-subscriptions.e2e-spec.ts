import { getRepositoryToken } from '@nestjs/typeorm';
import { addMonths, subMonths } from 'date-fns';
import { gql } from 'graphql-tag';
import { Repository } from 'typeorm';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { CsaSubscriptionEntity } from '../src/groups/entities/csa-subscription.entity';
import { GroupEntity } from '../src/groups/entities/group.entity';
import { CsaSubscriptionsService } from '../src/groups/services/csa-subscriptions.service';
import { UserRight } from '../src/groups/services/user-groups.service';
import { OperationType } from '../src/payments/OperationType';
import { SubscriptionSharesService } from '../src/payments/services/subscription-shares.service';
import { UserEntity } from '../src/users/models/user.entity';
import { CatalogEntity } from '../src/vendors/entities/catalog.entity';
import { VendorEntity } from '../src/vendors/entities/vendor.entity';
import { closeTestApp, createApolloClient, initTestApp, TestContextHelper } from './utils';

const CATALOGS = gql`
  query unsettledCatalogs($groupId: Int!) {
    unsettledCatalogs(groupId: $groupId) {
      id
      name
      balance
      subscriptions { subscriptionId userId user { lastName } user2 { lastName } balance }
    }
  }
`;

const now = new Date();

describe('Unsettled subscriptions (e2e)', () => {
  let testHelper: TestContextHelper;
  let generators: DatasetGenerators;

  beforeAll(async () => {
    testHelper = await initTestApp();
    generators = await testHelper.getGenerators();
  });

  afterAll(async () => {
    await closeTestApp(testHelper);
  });

  const genMember = async (group: GroupEntity, lastName: string, rights?: { right: string; params: string[] | null }[]) => {
    const user = await generators.genUser({ lastName });
    await generators.genUserGroup({ userIdOrEntity: user, groupIdOrEntity: group, rights });
    return user;
  };

  const subscribe = async (
    catalog: CatalogEntity,
    user: UserEntity,
    { orders = [[3, 10]], paid = 0, user2 }: { orders?: number[][]; paid?: number; user2?: UserEntity } = {},
  ): Promise<CsaSubscriptionEntity> => {
    const subscription = await generators.genCsaSubscription({ catalogIdOrEntity: catalog, userIdOrEntity: user });
    const repo = testHelper.app.get<Repository<CsaSubscriptionEntity>>(getRepositoryToken(CsaSubscriptionEntity));
    await repo.update(subscription.id, {
      startDate: catalog.startDate,
      endDate: catalog.endDate,
      userId2: user2?.id ?? null,
    });
    const product = await generators.genProduct({ catalogIdOrEntity: catalog, price: 10 });
    for (const [quantity, productPrice] of orders) {
      await generators.genUserOrder({
        quantity,
        productPrice,
        productIdOrEntity: product,
        userIdOrEntity: user,
        csaSubscriptionIdOrEntity: subscription,
      });
    }
    if (paid) {
      await generators.genOperation({
        amount: paid,
        type: OperationType.Payment,
        csaSubscriptionIdOrEntity: subscription,
        userIdOrEntity: user,
        groupIdOrEntity: catalog.groupId,
      });
    }
    return subscription;
  };

  const genData = async () => {
    const group = await generators.genGroup({});
    const genCatalog = (name: string, startDate: Date, endDate: Date) =>
      generators.genCatalog({ name, groupIdOrdEntity: group, startDate, endDate });
    const recent = await genCatalog('recent', subMonths(now, 12), subMonths(now, 1));
    const older = await genCatalog('older', subMonths(now, 24), subMonths(now, 5));
    const running = await genCatalog('running', subMonths(now, 1), addMonths(now, 6));
    const closed = await genCatalog('closed', subMonths(now, 24), subMonths(now, 7));
    const keptOpen = await genCatalog('keptOpen', subMonths(now, 24), subMonths(now, 8));
    const closedEarly = await genCatalog('closedEarly', subMonths(now, 12), subMonths(now, 1));
    const catalogsRepo = testHelper.app.get<Repository<CatalogEntity>>(getRepositoryToken(CatalogEntity));
    await catalogsRepo.update(keptOpen.id, { paymentsClosed: false });
    await catalogsRepo.update(closedEarly.id, { paymentsClosed: true });
    const settled = await genCatalog('settled', subMonths(now, 12), subMonths(now, 1));

    const zoe = await genMember(group, 'Zola');
    const adam = await genMember(group, 'adam');
    const catalogAdmin = (params: string[] | null) => [{ right: UserRight.catalogAdmin, params }];
    return {
      group,
      recent,
      older,
      keptOpen,
      zoe,
      adam,
      allCatalogsManager: await genMember(group, 'All', catalogAdmin(null)),
      olderManager: await genMember(group, 'Older', catalogAdmin([older.id.toString()])),
      zoeRecent: await subscribe(recent, zoe, { paid: 10 }),
      adamRecent: await subscribe(recent, adam, { user2: zoe }),
      zoeOlder: await subscribe(older, zoe, { paid: 29.99 }),
      // trop-perçu : ni affiché, ni déduit
      adamOlder: await subscribe(older, adam, { paid: 50 }),
      zoeRunning: await subscribe(running, zoe),
      zoeClosed: await subscribe(closed, zoe),
      zoeKeptOpen: await subscribe(keptOpen, zoe),
      zoeClosedEarly: await subscribe(closedEarly, zoe),
      zoeSettled: await subscribe(settled, zoe, { paid: 30 }),
    };
  };

  const queryCatalogs = (user: UserEntity | undefined, groupId: number) =>
    createApolloClient(testHelper, user).query({ query: CATALOGS, variables: { groupId } });

  it('lists the ended catalogs with negative balances and open accounts, latest first', async () => {
    const { group, recent, older, keptOpen, allCatalogsManager, zoeRecent, adamRecent, zoeOlder, zoeKeptOpen } = await genData();

    const { data, errors } = await queryCatalogs(allCatalogsManager, group.id);

    expect(errors).toBeUndefined();
    expect(data.unsettledCatalogs).toEqual([
      {
        id: recent.id,
        name: 'recent',
        balance: -50,
        subscriptions: [
          { subscriptionId: adamRecent.id, userId: adamRecent.userId, user: { lastName: 'adam' }, user2: { lastName: 'Zola' }, balance: -30 },
          { subscriptionId: zoeRecent.id, userId: zoeRecent.userId, user: { lastName: 'Zola' }, user2: null, balance: -20 },
        ],
      },
      {
        id: older.id,
        name: 'older',
        balance: -0.01,
        subscriptions: [{ subscriptionId: zoeOlder.id, userId: zoeOlder.userId, user: { lastName: 'Zola' }, user2: null, balance: -0.01 }],
      },
      {
        id: keptOpen.id,
        name: 'keptOpen',
        balance: -30,
        subscriptions: [{ subscriptionId: zoeKeptOpen.id, userId: zoeKeptOpen.userId, user: { lastName: 'Zola' }, user2: null, balance: -30 }],
      },
    ]);
  });

  it('limits the catalogs to those managed by the user', async () => {
    const { group, older, olderManager } = await genData();

    const { data, errors } = await queryCatalogs(olderManager, group.id);

    expect(errors).toBeUndefined();
    expect(data.unsettledCatalogs.map(({ id }) => id)).toEqual([older.id]);
  });

  it('shows the vendor their own catalogs, without any given right', async () => {
    const { group, recent } = await genData();
    const vendorUser = await genMember(group, 'Vendor');
    const vendorsRepo = testHelper.app.get<Repository<VendorEntity>>(getRepositoryToken(VendorEntity));
    await vendorsRepo.update(recent.vendorId, { userId: vendorUser.id });

    const { data, errors } = await queryCatalogs(vendorUser, group.id);

    expect(errors).toBeUndefined();
    expect(data.unsettledCatalogs.map(({ id }) => id)).toEqual([recent.id]);
    const other = await genData();
    expect((await queryCatalogs(vendorUser, other.group.id)).errors).toHaveLength(1);
  });

  it('refuses the catalogs to the other users', async () => {
    const { group, zoe } = await genData();
    const other = await genData();

    for (const user of [zoe, other.allCatalogsManager, undefined]) {
      expect((await queryCatalogs(user, group.id)).errors).toHaveLength(1);
    }
  });

  it('rounds the orders like the other pages', async () => {
    const { recent, zoe } = await genData();
    // demi-centimes : 0.625, 1.125 et 1.005 (dont la valeur flottante est inférieure)
    const orders = [[0.25, 2.5], [0.25, 4.5], [1, 1.005], [0.333, 7.77], [1.1, 2.35]];
    const subscription = await subscribe(recent, zoe, { orders, paid: 1.1 });

    const shares = await testHelper.app.get(SubscriptionSharesService).getShares([subscription.id]);

    const expected = await testHelper.app.get(CsaSubscriptionsService).getBalance(subscription);
    expect(shares.get(subscription.id)[0].balance).toBeCloseTo(expected, 5);
    expect(expected).toBeLessThan(0);
  });
});
