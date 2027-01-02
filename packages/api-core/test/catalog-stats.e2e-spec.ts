import { getRepositoryToken } from '@nestjs/typeorm';
import { Unit } from 'camap-common';
import { addDays, addHours, startOfDay } from 'date-fns';
import { Repository } from 'typeorm';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { CsaSubscriptionEntity } from '../src/groups/entities/csa-subscription.entity';
import { GroupEntity } from '../src/groups/entities/group.entity';
import { DistributionEntity } from '../src/shop/entities/distribution.entity';
import { MultiDistribEntity } from '../src/shop/entities/multi-distrib.entity';
import { UserOrderEntity } from '../src/shop/entities/user-order.entity';
import { CatalogStats } from '../src/shop/types/catalog-stats.type';
import { UserEntity } from '../src/users/models/user.entity';
import { CatalogType } from '../src/vendors/catalog.interface';
import { CatalogEntity } from '../src/vendors/entities/catalog.entity';
import { ProductEntity } from '../src/vendors/entities/product.entity';
import { describeAccess } from './access';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

const QUERY = `query($catalogId: Int!) { catalogStats(catalogId: $catalogId) {
  catalogId catalogName isClassic ordersTotal distributedTotal membersCount subscriptionsCount
  products { productId name ref qt unitType isMeasured active quantity distributedQuantity ordersTotal subscriptionsCount distributionsCount }
  distributions { distributionId start isPast ordersCount ordersTotal absencesCount }
} }`;

type CatalogProps = Parameters<DatasetGenerators['genCatalog']>[0];
type ProductProps = Parameters<DatasetGenerators['genProduct']>[0];

interface Order {
  distributionId: number;
  product: ProductEntity;
  quantity?: number;
  price?: number;
}

describe('Statistics of a catalog (e2e)', () => {
  let helper: TestContextHelper;
  let generators: DatasetGenerators;
  let group: GroupEntity;
  let manager: UserEntity;

  const repository = <T>(entity: new () => T) => helper.app.get<Repository<T>>(getRepositoryToken(entity));

  const genCatalog = (props: CatalogProps = {}) => generators.genCatalog({ groupIdOrdEntity: group, ...props });
  const genProduct = (catalog: CatalogEntity, props: ProductProps = {}) =>
    generators.genProduct({ catalogIdOrEntity: catalog, ...props });

  const genDate = async (catalog: CatalogEntity, days: number): Promise<number> => {
    const multiDistrib = await generators.genMultiDistrib({
      groupIdOrEntity: group,
      placeIdOrEntity: group.placeId,
      distribStartDate: addHours(startOfDay(addDays(new Date(), days)), 12),
    });
    const { id } = await generators.genDistribution({
      catalogIdOrEntity: catalog,
      multiDistribIdOrEntity: multiDistrib,
      placeIdOrEntity: group.placeId,
      date: multiDistrib.raw_distribStartDate,
      end: multiDistrib.raw_distribEndDate,
    });
    return id;
  };

  const genSubscription = async (
    catalog: CatalogEntity,
    orders: Order[],
    absentDistribIds?: number[],
  ): Promise<CsaSubscriptionEntity> => {
    const user = await generators.genUser({});
    const subscription = await generators.genCsaSubscription({
      catalogIdOrEntity: catalog,
      userIdOrEntity: user,
      absentDistribIds,
    });
    for (const { distributionId, product, quantity = 1, price = 10 } of orders) {
      await generators.genUserOrder({
        quantity,
        productPrice: price,
        userIdOrEntity: user,
        productIdOrEntity: product,
        distributionIdOrEntity: distributionId,
        csaSubscriptionIdOrEntity: subscription,
      });
    }
    return subscription;
  };

  const request = async <T>(query: string, { id }: CatalogEntity): Promise<T> => {
    const { data, errors } = await helper.createApolloClient(manager).query({ query, variables: { catalogId: id } });
    expect(errors).toBeUndefined();
    return data;
  };
  const getStats = async (catalog: CatalogEntity) =>
    (await request<{ catalogStats: CatalogStats }>(QUERY, catalog)).catalogStats;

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
    describeAccess('catalogStats', () => helper, {
      query: QUERY,
      variables: async (context) => ({
        catalogId: (await context.generators.genCatalog({ groupIdOrdEntity: context.group })).id,
      }),
      managerRight: 'ContractAdmin',
      allowed: ['manager', 'superAdmin'],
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

  it('describes a catalog without distribution, product nor subscription', async () => {
    const catalog = await genCatalog();
    expect(await getStats(catalog)).toMatchObject({
      catalogId: catalog.id,
      catalogName: catalog.name,
      isClassic: false,
      ordersTotal: 0,
      distributedTotal: 0,
      membersCount: 0,
      subscriptionsCount: 0,
      products: [],
      distributions: [],
    });
  });

  it('gives the orders by product, the highest amounts first', async () => {
    const catalog = await genCatalog();
    const [past, next] = [await genDate(catalog, -3), await genDate(catalog, 5)];
    const eggs = await genProduct(catalog, { name: 'Œufs' });
    const jam = await genProduct(catalog, { name: 'Confiture' });
    await genSubscription(catalog, [
      { distributionId: past, product: eggs, quantity: 2, price: 3 },
      { distributionId: next, product: eggs, quantity: 1, price: 3 },
      { distributionId: next, product: jam, quantity: 4, price: 5 },
    ]);
    await genSubscription(catalog, [{ distributionId: past, product: eggs, quantity: 1, price: 3 }]);
    const other = await genCatalog();
    await genSubscription(other, [
      { distributionId: await genDate(other, 5), product: await genProduct(other), price: 99 },
    ]);

    const stats = await getStats(catalog);
    expect(stats).toMatchObject({ ordersTotal: 32, distributedTotal: 9, membersCount: 2, subscriptionsCount: 2 });
    expect(stats.products).toMatchObject([
      { name: 'Confiture', quantity: 4, distributedQuantity: 0, ordersTotal: 20, subscriptionsCount: 1, distributionsCount: 1 },
      { name: 'Œufs', quantity: 4, distributedQuantity: 3, ordersTotal: 12, subscriptionsCount: 2, distributionsCount: 2 },
    ]);
  });

  it('keeps the price paid when the product has changed since', async () => {
    const catalog = await genCatalog();
    const product = await genProduct(catalog, { price: 3 });
    await genSubscription(catalog, [{ distributionId: await genDate(catalog, 5), product, quantity: 2, price: 3 }]);
    await repository(ProductEntity).update(product.id, { price: 50 });
    const stats = await getStats(catalog);
    expect(stats.ordersTotal).toBe(6);
    expect(stats.products[0].ordersTotal).toBe(6);
  });

  it('gives the active products without order, and the inactive ones only with orders', async () => {
    const catalog = await genCatalog();
    const distributionId = await genDate(catalog, 5);
    const removed = await genProduct(catalog, { name: 'Retiré', active: false });
    await genProduct(catalog, { name: 'Jamais vendu', active: false });
    await genProduct(catalog, { name: 'Sans succès' });
    await genSubscription(catalog, [{ distributionId, product: removed }]);
    const stats = await getStats(catalog);
    expect(stats.ordersTotal).toBe(10);
    expect(stats.products).toMatchObject([
      { name: 'Retiré', active: false, quantity: 1, ordersTotal: 10 },
      { name: 'Sans succès', active: true, quantity: 0, ordersTotal: 0, subscriptionsCount: 0, distributionsCount: 0 },
    ]);
  });

  it('ignores the orders without quantity', async () => {
    const catalog = await genCatalog();
    const distributionId = await genDate(catalog, 5);
    const product = await genProduct(catalog);
    await genSubscription(catalog, [{ distributionId, product }]);
    await genSubscription(catalog, [{ distributionId, product, quantity: 0 }]);
    const stats = await getStats(catalog);
    expect(stats.products).toMatchObject([{ quantity: 1, subscriptionsCount: 1 }]);
    expect(stats.distributions).toMatchObject([{ ordersCount: 1, ordersTotal: 10 }]);
  });

  it.each<[string, ProductProps, number, boolean]>([
    ['items', {}, 2.5, false],
    ['bulk', { bulk: true }, 1.25, true],
    ['variable price', { variablePrice: true }, 1.25, true],
    ['several weights', { multiWeight: true }, 1.25, true],
  ])('gives the quantity of a product sold by %s', async (_, props, quantity, isMeasured) => {
    const catalog = await genCatalog();
    const distributionId = await genDate(catalog, -5);
    const product = await genProduct(catalog, { qt: 0.5, unitType: Unit.Kilogram, ...props });
    await genSubscription(catalog, [{ distributionId, product, quantity: 2.5 }]);
    expect((await getStats(catalog)).products).toMatchObject([
      { qt: 0.5, isMeasured, quantity, distributedQuantity: quantity },
    ]);
  });

  it('counts both members of an alternating subscription, and each member once', async () => {
    const catalog = await genCatalog({ type: CatalogType.TYPE_CONSTORDERS });
    const [first, second] = [await genSubscription(catalog, []), await genSubscription(catalog, [])];
    await repository(CsaSubscriptionEntity).update(first.id, { userId2: second.userId });
    const third = await generators.genUser({});
    await repository(CsaSubscriptionEntity).update(second.id, { userId2: third.id });
    expect(await getStats(catalog)).toMatchObject({ isClassic: true, membersCount: 3, subscriptionsCount: 2 });
  });

  it('gives the distributions in chronological order, with the absences', async () => {
    const catalog = await genCatalog({ absentDistribsMaxNb: 1 });
    const [later, past, next] = [await genDate(catalog, 12), await genDate(catalog, -3), await genDate(catalog, 5)];
    const product = await genProduct(catalog);
    await genSubscription(catalog, [past, next].map((distributionId) => ({ distributionId, product })), [later]);
    // as camap-hx, the absences beyond the maximum are ignored
    await genSubscription(catalog, [{ distributionId: past, product, price: 2.5 }], [next, later]);
    const { distributions } = await getStats(catalog);
    expect(distributions).toMatchObject([
      { distributionId: past, isPast: true, ordersCount: 2, ordersTotal: 12.5, absencesCount: 0 },
      { distributionId: next, isPast: false, ordersCount: 1, ordersTotal: 10, absencesCount: 1 },
      { distributionId: later, isPast: false, ordersCount: 0, ordersTotal: 0, absencesCount: 1 },
    ]);
    const { multiDistribId } = await repository(DistributionEntity).findOne(past);
    const multiDistrib = await repository(MultiDistribEntity).findOne(multiDistribId);
    expect(distributions[0].start).toBe(multiDistrib.distribStartDate.toISOString());
  });

  describe('when a distribution was merged into another one', () => {
    it.each<[string, number, number | undefined, number]>([
      ['does not count an absence when a basket remains', 1, 1, 0],
      ['counts an absence without any order', 1, undefined, 1],
      ['counts an absence whose orders have no quantity', 1, 0, 1],
      ['counts once a member absent at both distributions', 2, undefined, 1],
    ])('%s', async (_, absencesNb, quantity, absencesCount) => {
      const catalog = await genCatalog({ type: CatalogType.TYPE_CONSTORDERS, absentDistribsMaxNb: 2 });
      const [merged, other] = [await genDate(catalog, 5), await genDate(catalog, 12)];
      const product = await genProduct(catalog);
      await genSubscription(
        catalog,
        [
          // a basket on another date does not change anything
          { distributionId: other, product },
          ...(quantity === undefined ? [] : [{ distributionId: merged, product, quantity }]),
        ],
        Array(absencesNb).fill(merged),
      );
      // nor does the basket of another member
      await genSubscription(catalog, [{ distributionId: merged, product }]);
      expect((await getStats(catalog)).distributions).toMatchObject([
        { distributionId: merged, absencesCount },
        { distributionId: other, absencesCount: 0 },
      ]);
    });
  });

  it('has the same total as the summary of the catalog, by product and by distribution', async () => {
    const catalog = await genCatalog();
    const dates = [await genDate(catalog, -3), await genDate(catalog, 5)];
    const products = [await genProduct(catalog), await genProduct(catalog, { active: false })];
    for (const price of [3.335, 1.005, 0.333]) {
      await genSubscription(
        catalog,
        dates.flatMap((distributionId) =>
          products.map((product) => ({ distributionId, product, quantity: 1.37, price })),
        ),
      );
    }
    const { id: subscriptionId } = await repository(CsaSubscriptionEntity).findOne({ catalogId: catalog.id });
    await repository(UserOrderEntity).update({ subscriptionId }, { feesRate: 5 });

    const stats = await getStats(catalog);
    const { catalogSummary } = await request<{ catalogSummary: { payments: { ordersTotal: number } } }>(
      'query($catalogId: Int!) { catalogSummary(catalogId: $catalogId) { catalogId payments { ordersTotal } } }',
      catalog,
    );
    const sum = (rows: { ordersTotal: number }[]) => rows.reduce((total, { ordersTotal }) => total + ordersTotal, 0);
    expect(stats.ordersTotal).toBeGreaterThan(0);
    expect(stats.ordersTotal).toBe(catalogSummary.payments.ordersTotal);
    expect(sum(stats.products)).toBeCloseTo(stats.ordersTotal, 5);
    expect(sum(stats.distributions)).toBeCloseTo(stats.ordersTotal, 5);
  });
});
