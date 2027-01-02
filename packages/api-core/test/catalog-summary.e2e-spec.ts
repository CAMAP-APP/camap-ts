import { getRepositoryToken } from '@nestjs/typeorm';
import { addDays, addHours, startOfDay, subHours } from 'date-fns';
import { Repository } from 'typeorm';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { CsaSubscriptionEntity } from '../src/groups/entities/csa-subscription.entity';
import { GroupEntity } from '../src/groups/entities/group.entity';
import { VolunteerEntity } from '../src/groups/entities/volunteer.entity';
import { OperationType } from '../src/payments/OperationType';
import { DistributionEntity } from '../src/shop/entities/distribution.entity';
import { MultiDistribEntity } from '../src/shop/entities/multi-distrib.entity';
import { UserOrderEntity } from '../src/shop/entities/user-order.entity';
import { CatalogSummary } from '../src/shop/types/catalog-summary.type';
import { UserEntity } from '../src/users/models/user.entity';
import { CatalogType } from '../src/vendors/catalog.interface';
import { CatalogEntity } from '../src/vendors/entities/catalog.entity';
import { describeAccess } from './access';
import { VendorDisabledReason } from '../src/vendors/entities/vendor.entity';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

const QUERY = `query($catalogId: Int!) { catalogSummary(catalogId: $catalogId) {
  catalogId isClassic startDate endDate isEnded distribMinOrdersTotal catalogMinOrdersTotal absences { maxCount startDate endDate }
  contact { name email phone } contactMemberId vendor { name email phone } vendorPageId activeProductsCount
  distributionsCount pastDistributionsCount
  nextDistribution { distributionId start end placeName ordersCount ordersTotal absencesCount orderEnd }
  subscriptionsCount alternatingSubscriptionsCount
  payments { ordersTotal paymentsTotal dueTotal overpaidTotal debtorsCount areClosed isOverdue }
  vacancies { multiDistribId start roleNames }
} }`;

const NO_PAYMENT = { ordersTotal: 0, paymentsTotal: 0, dueTotal: 0, overpaidTotal: 0, debtorsCount: 0, isOverdue: false };

type CatalogProps = Parameters<DatasetGenerators['genCatalog']>[0];

describe('Summary of a catalog (e2e)', () => {
  let helper: TestContextHelper;
  let generators: DatasetGenerators;
  let group: GroupEntity;
  let manager: UserEntity;

  const repository = <T>(entity: new () => T) => helper.app.get<Repository<T>>(getRepositoryToken(entity));

  const noon = (days: number) => addHours(startOfDay(addDays(new Date(), days)), 12);

  const genCatalog = (props: CatalogProps = {}) => generators.genCatalog({ groupIdOrdEntity: group, ...props });

  const genDate = async (catalog: CatalogEntity, days: number, volunteerRolesIds?: number[]) => {
    const multiDistrib = await generators.genMultiDistrib({
      groupIdOrEntity: group,
      placeIdOrEntity: group.placeId,
      distribStartDate: noon(days),
      volunteerRolesIds,
    });
    const distribution = await generators.genDistribution({
      catalogIdOrEntity: catalog,
      multiDistribIdOrEntity: multiDistrib,
      placeIdOrEntity: group.placeId,
      date: multiDistrib.raw_distribStartDate,
      end: multiDistrib.raw_distribEndDate,
      orderEndDate: noon(days - 2),
    });
    return { multiDistrib, distribution };
  };

  /** A subscription with one order on each date, and a payment */
  const genSubscription = async (
    catalog: CatalogEntity,
    dates: { distribution: { id: number } }[],
    price: number,
    paid: number,
  ): Promise<CsaSubscriptionEntity> => {
    const user = await generators.genUser({});
    const subscription = await generators.genCsaSubscription({ catalogIdOrEntity: catalog, userIdOrEntity: user });
    for (const { distribution } of dates) {
      await generators.genUserOrder({
        quantity: 1,
        productPrice: price,
        userIdOrEntity: user,
        distributionIdOrEntity: distribution.id,
        csaSubscriptionIdOrEntity: subscription,
      });
    }
    if (paid) await pay(subscription, user.id, paid);
    return subscription;
  };

  const pay = (subscription: CsaSubscriptionEntity, userId: number, amount: number) =>
    generators.genOperation({
      type: OperationType.Payment,
      amount,
      csaSubscriptionIdOrEntity: subscription,
      userIdOrEntity: userId,
      groupIdOrEntity: group,
    });

  const getSummary = async ({ id }: CatalogEntity): Promise<CatalogSummary> => {
    const { data, errors } = await helper
      .createApolloClient(manager)
      .query({ query: QUERY, variables: { catalogId: id } });
    expect(errors).toBeUndefined();
    return data.catalogSummary;
  };

  beforeAll(async () => {
    helper = await initTestApp();
    generators = await helper.getGenerators();
    manager = await generators.genUser({ rights: [] });
  });

  beforeEach(async () => {
    group = await generators.genGroup({});
    await repository(GroupEntity).update(group.id, {
      vacantVolunteerRolesMailDaysBeforeDutyPeriod: 7,
      daysBeforeDutyPeriodsOpen: 60,
    });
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
    describeAccess('catalogSummary', () => helper, {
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

  it('describes a catalog without distribution nor subscription', async () => {
    const vendor = await generators.genVendor({ name: 'Ferme', email: 'ferme@example.org' });
    const catalog = await genCatalog({
      vendorIdOrdEntity: vendor,
      startDate: new Date(2026, 0, 2),
      endDate: new Date(2099, 2, 4),
    });
    expect(await getSummary(catalog)).toMatchObject({
      catalogId: catalog.id,
      isClassic: false,
      startDate: '2026-01-02',
      endDate: '2099-03-04',
      isEnded: false,
      distribMinOrdersTotal: 0,
      catalogMinOrdersTotal: 0,
      absences: null,
      contact: null,
      vendor: { name: 'Ferme', email: 'ferme@example.org', phone: null },
      activeProductsCount: 0,
      distributionsCount: 0,
      pastDistributionsCount: 0,
      nextDistribution: null,
      subscriptionsCount: 0,
      alternatingSubscriptionsCount: 0,
      payments: { ...NO_PAYMENT, areClosed: false },
      vacancies: [],
    });
  });

  it('gives the contact and the number of active products', async () => {
    const contact = await generators.genUser({ firstName: 'Ada', lastName: 'Martin', phone: '0102030405' });
    const catalog = await genCatalog({ contactIdOrEntity: contact });
    await generators.genProduct({ catalogIdOrEntity: catalog });
    await generators.genProduct({ catalogIdOrEntity: catalog, active: false });
    const summary = await getSummary(catalog);
    expect(summary.contact).toMatchObject({ name: 'MARTIN Ada', email: contact.email, phone: '0102030405' });
    expect(summary.activeProductsCount).toBe(1);
  });

  describe('rules of the contract', () => {
    const period = { absencesStartDate: new Date(2027, 1, 1), absencesEndDate: new Date(2027, 3, 30, 23, 59, 59) };
    const absences = { maxCount: 2, startDate: '2027-02-01', endDate: '2027-04-30' };

    it('gives the minimums and the absences of a variable contract', async () => {
      const catalog = await genCatalog({ distribMinOrdersTotal: 10, absentDistribsMaxNb: 2 });
      await repository(CatalogEntity).update(catalog.id, { catalogMinOrdersTotal: 150, ...period });
      expect(await getSummary(catalog)).toMatchObject({ distribMinOrdersTotal: 10, catalogMinOrdersTotal: 150, absences });
    });

    it('has no absence in a variable contract without minimum on each distribution', async () => {
      const catalog = await genCatalog({ absentDistribsMaxNb: 2 });
      await repository(CatalogEntity).update(catalog.id, period);
      expect((await getSummary(catalog)).absences).toBeNull();
    });

    it('gives the absences of a classic contract, which has no minimum', async () => {
      const catalog = await genCatalog({
        type: CatalogType.TYPE_CONSTORDERS,
        distribMinOrdersTotal: 10,
        absentDistribsMaxNb: 2,
      });
      await repository(CatalogEntity).update(catalog.id, period);
      expect(await getSummary(catalog)).toMatchObject({ distribMinOrdersTotal: 0, absences });
    });

    it('counts the absences on the next distribution', async () => {
      const catalog = await genCatalog({ type: CatalogType.TYPE_CONSTORDERS, absentDistribsMaxNb: 1 });
      await repository(CatalogEntity).update(catalog.id, period);
      const [next, later] = [await genDate(catalog, 5), await genDate(catalog, 12)].map(
        ({ distribution }) => distribution.id,
      );
      // as camap-hx, the absences beyond the maximum are ignored
      for (const absentDistribIds of [[next], [later], [later, next], []]) {
        await generators.genCsaSubscription({ catalogIdOrEntity: catalog, absentDistribIds });
      }
      expect((await getSummary(catalog)).nextDistribution.absencesCount).toBe(1);
    });

    describe('when another distribution was merged into the next one', () => {
      const genMerged = async (absencesNb: number, quantity?: number) => {
        const catalog = await genCatalog({ type: CatalogType.TYPE_CONSTORDERS, absentDistribsMaxNb: 2 });
        const date = await genDate(catalog, 5);
        await repository(DistributionEntity).update(date.distribution.id, { quantities: 2 });
        const subscription = await genSubscription(catalog, quantity === undefined ? [] : [date], 10, 0);
        if (quantity !== undefined)
          await repository(UserOrderEntity).update({ subscriptionId: subscription.id }, { quantity });
        await repository(CsaSubscriptionEntity).update(subscription.id, {
          absentDistribIds: Array(absencesNb).fill(date.distribution.id).join(','),
        });
        // the basket of another member does not change anything
        await genSubscription(catalog, [date], 10, 0);
        return (await getSummary(catalog)).nextDistribution;
      };

      it('does not count an absence when a basket remains', async () => {
        expect(await genMerged(1, 1)).toMatchObject({ absencesCount: 0, ordersCount: 2 });
      });

      it('counts an absence without any basket', async () => {
        expect(await genMerged(1)).toMatchObject({ absencesCount: 1, ordersCount: 1 });
        expect(await genMerged(1, 0)).toMatchObject({ absencesCount: 1, ordersCount: 1 });
      });

      it('counts once a member absent at both distributions', async () => {
        expect(await genMerged(2)).toMatchObject({ absencesCount: 1, ordersCount: 1 });
      });
    });
  });

  it('links to the contact only for those who can open the page of a member', async () => {
    const contact = await generators.genUser({});
    const catalog = await genCatalog({ contactIdOrEntity: contact });
    const setRights = (rights: { right: string }[]) =>
      generators.genUserGroup({ userIdOrEntity: manager, groupIdOrEntity: group, rights });

    await setRights([{ right: 'ContractAdmin' }, { right: 'Membership' }]);
    expect((await getSummary(catalog)).contactMemberId).toBeNull(); // the contact has left the group

    await generators.genUserGroup({ userIdOrEntity: contact, groupIdOrEntity: group });
    expect((await getSummary(catalog)).contactMemberId).toBe(contact.id);

    await setRights([{ right: 'ContractAdmin' }]);
    expect(await getSummary(catalog)).toMatchObject({ contactMemberId: null, contact: { email: contact.email } });
  });

  it('links to the vendor unless they are disabled', async () => {
    const vendor = await generators.genVendor({ name: 'Ferme' });
    const disabled = await generators.genVendor({ name: 'Ferme', disabled: VendorDisabledReason.Banned });
    expect((await getSummary(await genCatalog({ vendorIdOrdEntity: vendor }))).vendorPageId).toBe(vendor.id);
    expect((await getSummary(await genCatalog({ vendorIdOrdEntity: disabled }))).vendorPageId).toBeNull();
  });

  describe('distributions', () => {
    it('gives the next one and the progress', async () => {
      const catalog = await genCatalog();
      const dates = [await genDate(catalog, 12), await genDate(catalog, -3), await genDate(catalog, 5)];
      const next = dates[2];
      await genSubscription(catalog, dates, 10.5, 0);
      await genSubscription(catalog, [next], 20, 0);
      await genSubscription(await genCatalog(), [next], 99, 0);

      const summary = await getSummary(catalog);
      expect(summary).toMatchObject({ distributionsCount: 3, pastDistributionsCount: 1 });
      const multiDistrib = await repository(MultiDistribEntity).findOne(next.multiDistrib.id);
      expect(summary.nextDistribution).toMatchObject({
        distributionId: next.distribution.id,
        start: multiDistrib.distribStartDate.toISOString(),
        end: multiDistrib.distribEndDate.toISOString(),
        placeName: (await multiDistrib.place).name,
        ordersTotal: 30.5,
        orderEnd: expect.any(String),
      });
    });

    it('counts the members with an order', async () => {
      const catalog = await genCatalog();
      const date = await genDate(catalog, 5);
      await genSubscription(catalog, [date], 10, 0);
      const absent = await genSubscription(catalog, [date], 10, 0);
      await repository(UserOrderEntity).update({ subscriptionId: absent.id }, { quantity: 0 });
      expect((await getSummary(catalog)).nextDistribution).toMatchObject({ ordersCount: 1, ordersTotal: 10 });
    });

    it('keeps the distribution in progress as the next one', async () => {
      const catalog = await genCatalog();
      const { multiDistrib, distribution } = await genDate(catalog, 5);
      await genDate(catalog, 6);
      // the database has the time of Paris, one or two hours ahead
      await repository(MultiDistribEntity).update(multiDistrib.id, {
        raw_distribStartDate: subHours(new Date(), 1),
        raw_distribEndDate: addHours(new Date(), 4),
      });
      const summary = await getSummary(catalog);
      expect(summary.pastDistributionsCount).toBe(0);
      expect(summary.nextDistribution.distributionId).toBe(distribution.id);
    });

    it('has no closing date of the orders for a classic contract', async () => {
      const catalog = await genCatalog({ type: CatalogType.TYPE_CONSTORDERS });
      await genDate(catalog, 5);
      const summary = await getSummary(catalog);
      expect(summary.isClassic).toBe(true);
      expect(summary.nextDistribution.orderEnd).toBeNull();
    });

    it('has no next one once they are all past', async () => {
      const catalog = await genCatalog({ endDate: noon(-1) });
      await genDate(catalog, -3);
      expect(await getSummary(catalog)).toMatchObject({
        isEnded: true,
        distributionsCount: 1,
        pastDistributionsCount: 1,
        nextDistribution: null,
      });
    });

    it('is not ended on its last day', async () => {
      expect((await getSummary(await genCatalog({ endDate: startOfDay(addDays(new Date(), 1)) }))).isEnded).toBe(false);
    });
  });

  describe('payments', () => {
    it('does not deduct from the debts what others have overpaid', async () => {
      const catalog = await genCatalog();
      const dates = [await genDate(catalog, 5), await genDate(catalog, 12)];
      await genSubscription(catalog, dates, 50, 130); // 30 overpaid
      await genSubscription(catalog, dates, 50, 20); // 80 due
      await genSubscription(catalog, dates, 50, 100);
      const { subscriptionsCount, payments } = await getSummary(catalog);
      expect(subscriptionsCount).toBe(3);
      expect(payments).toMatchObject({
        ordersTotal: 300,
        paymentsTotal: 250,
        dueTotal: 80,
        overpaidTotal: 30,
        debtorsCount: 1,
        areClosed: false,
        isOverdue: false,
      });
    });

    it('shares an alternating subscription between its members', async () => {
      const catalog = await genCatalog({ type: CatalogType.TYPE_CONSTORDERS });
      const dates = [await genDate(catalog, 5), await genDate(catalog, 12)];
      const second = await generators.genUser({});
      // the holder pays everything: 10 more than their turn, the second owes their own
      const subscription = await genSubscription(catalog, dates, 10, 20);
      await repository(CsaSubscriptionEntity).update(subscription.id, { userId2: second.id, splitPayments: true });
      await repository(UserOrderEntity).update({ subscriptionId: subscription.id }, { userId2: second.id });

      const summary = await getSummary(catalog);
      expect(summary).toMatchObject({ subscriptionsCount: 1, alternatingSubscriptionsCount: 1 });
      expect(summary.payments).toMatchObject({
        ordersTotal: 20,
        paymentsTotal: 20,
        dueTotal: 10,
        overpaidTotal: 10,
        debtorsCount: 1,
      });
    });

    it.each([
      ['not 31 days before the end', 31, false],
      ['from 30 days before the end', 30, true],
      ['after the end', -10, true],
    ])('reports the debts %s', async (_, days, isOverdue) => {
      const catalog = await genCatalog({ endDate: noon(days) });
      await genSubscription(catalog, [await genDate(catalog, -20)], 10, 0);
      expect((await getSummary(catalog)).payments).toMatchObject({ isOverdue, dueTotal: 10 });
    });

    it('reports nothing once everything is paid', async () => {
      const catalog = await genCatalog({ endDate: noon(-10) });
      await genSubscription(catalog, [await genDate(catalog, -20)], 10, 10);
      expect((await getSummary(catalog)).payments.isOverdue).toBe(false);
    });

    it('reports nothing once the accounts are closed, unless the group keeps them open', async () => {
      const catalog = await genCatalog({ endDate: noon(-200) });
      await genSubscription(catalog, [await genDate(catalog, -210)], 10, 0);
      expect((await getSummary(catalog)).payments).toMatchObject({ areClosed: true, isOverdue: false });
      await repository(CatalogEntity).update(catalog.id, { paymentsClosed: false });
      expect((await getSummary(catalog)).payments).toMatchObject({ areClosed: false, isOverdue: true });
    });
  });

  describe('volunteers', () => {
    const genRole = (catalog?: CatalogEntity) =>
      generators.genVolunteerRole({ groupIdOrEntity: group, catalogIdOrEntity: catalog });

    it('gives the vacant roles of the catalog and the general ones', async () => {
      const [catalog, other] = [await genCatalog(), await genCatalog()];
      const [own, general, filled, foreign] = [
        await genRole(catalog),
        await genRole(),
        await genRole(),
        await genRole(other),
      ];
      const { multiDistrib } = await genDate(catalog, 5, [own.id, general.id, filled.id, foreign.id]);
      await genDate(other, 3, [general.id]); // the catalog does not take part in it
      await repository(VolunteerEntity).save({
        userId: manager.id,
        multiDistribId: multiDistrib.id,
        volunteerRoleId: filled.id,
      });

      const { vacancies } = await getSummary(catalog);
      expect(vacancies).toHaveLength(1);
      expect(vacancies[0].multiDistribId).toBe(multiDistrib.id);
      expect([...vacancies[0].roleNames].sort()).toEqual([own.name, general.name].sort());
    });

    it('follows the delays of the group', async () => {
      const catalog = await genCatalog();
      const role = await genRole();
      const [first, second] = [await genDate(catalog, 5, [role.id]), await genDate(catalog, 12, [role.id])];
      await genDate(catalog, -3, [role.id]);
      const getIds = async () => (await getSummary(catalog)).vacancies.map(({ multiDistribId }) => multiDistribId);
      expect(await getIds()).toEqual([first.multiDistrib.id]);

      await repository(GroupEntity).update(group.id, { vacantVolunteerRolesMailDaysBeforeDutyPeriod: 20 });
      expect(await getIds()).toEqual([first.multiDistrib.id, second.multiDistrib.id]);

      // the members cannot register yet
      await repository(GroupEntity).update(group.id, { daysBeforeDutyPeriodsOpen: 2 });
      expect(await getIds()).toEqual([]);
    });
  });
});
