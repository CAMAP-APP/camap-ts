import { getRepositoryToken } from '@nestjs/typeorm';
import { addDays, addMonths, subDays, subMonths } from 'date-fns';
import { gql } from 'graphql-tag';
import { Repository } from 'typeorm';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { CsaSubscriptionEntity } from '../src/groups/entities/csa-subscription.entity';
import { GroupEntity } from '../src/groups/entities/group.entity';
import { MembershipEntity } from '../src/groups/entities/membership.entity';
import { UserRight } from '../src/groups/services/user-groups.service';
import { SubscriptionContractService } from '../src/groups/subscription-contract/subscription-contract.service';
import { OperationType } from '../src/payments/OperationType';
import { FileEntity } from '../src/tools/models/file.entity';
import { UserEntity } from '../src/users/models/user.entity';
import { CatalogType } from '../src/vendors/catalog.interface';
import { CatalogEntity, CatalogFlags } from '../src/vendors/entities/catalog.entity';
import { VendorEntity } from '../src/vendors/entities/vendor.entity';
import { closeTestApp, createApolloClient, initTestApp, TestContextHelper } from './utils';

const MY_CONTRACTS = gql`
  query myContracts($groupId: Int!) {
    myContracts(groupId: $groupId) {
      balance
      membership { isValid periodName }
      rights { right catalogId catalogName }
      contracts {
        id catalogId catalogName vendorImage isConstantOrders contractPdfEnabled isHolder balance canMoveAbsences
        user { lastName }
        user2 { lastName }
      }
    }
  }
`;

const MEMBER_CONTRACTS = gql`
  query memberContracts($groupId: Int!, $userId: Int!) {
    memberContracts(groupId: $groupId, userId: $userId) { id balance }
  }
`;

const ENDED_CONTRACTS = gql`
  query endedContracts($groupId: Int!, $userId: Int!, $page: Int!, $onlyUnbalanced: Boolean) {
    endedContracts(groupId: $groupId, userId: $userId, page: $page, onlyUnbalanced: $onlyUnbalanced) {
      total pageSize contracts { id balance canManagePayments paymentsClosed }
    }
  }
`;

const now = new Date();

describe('My contracts (e2e)', () => {
  let testHelper: TestContextHelper;
  let generators: DatasetGenerators;

  beforeAll(async () => {
    testHelper = await initTestApp();
    generators = await testHelper.getGenerators();
  });

  afterAll(async () => {
    await closeTestApp(testHelper);
  });

  const queryMyContracts = (user: UserEntity | undefined, groupId: number) =>
    createApolloClient(testHelper, user).query({ query: MY_CONTRACTS, variables: { groupId } });

  const genMember = async (group: GroupEntity, lastName: string) => {
    const user = await generators.genUser({ lastName });
    await generators.genUserGroup({ userIdOrEntity: user, groupIdOrEntity: group });
    return user;
  };

  const genManager = async (groupIdOrEntity: GroupEntity) => {
    const manager = await generators.genUser({ lastName: 'Manager' });
    await generators.genUserGroup({
      userIdOrEntity: manager,
      groupIdOrEntity,
      rights: [{ right: UserRight.members, params: null }],
    });
    return manager;
  };

  const subscribe = async (catalog: CatalogEntity, user: UserEntity, user2?: UserEntity) => {
    const subscription = await generators.genCsaSubscription({ catalogIdOrEntity: catalog, userIdOrEntity: user });
    await testHelper.app
      .get<Repository<CsaSubscriptionEntity>>(getRepositoryToken(CsaSubscriptionEntity))
      .update(subscription.id, {
        startDate: catalog.startDate,
        endDate: catalog.endDate,
        userId2: user2?.id ?? null,
      });
    await generators.genUserOrder({
      quantity: 3,
      productPrice: 10,
      productIdOrEntity: await generators.genProduct({ catalogIdOrEntity: catalog, price: 10 }),
      userIdOrEntity: user,
      csaSubscriptionIdOrEntity: subscription,
    });
    await generators.genOperation({
      amount: -30,
      type: OperationType.SubscriptionTotal,
      csaSubscriptionIdOrEntity: subscription,
      userIdOrEntity: user,
      groupIdOrEntity: catalog.groupId,
    });
    return subscription;
  };

  const genData = async (hasMembership = false) => {
    const group = await generators.genGroup({ hasMembership });
    const genCatalog = (name: string, endDate: Date, type: CatalogType, flags?: CatalogFlags[]) =>
      generators.genCatalog({ name, groupIdOrdEntity: group, startDate: subMonths(now, 12), endDate, type, flags });
    const classic = await genCatalog('A classic', addMonths(now, 1), CatalogType.TYPE_CONSTORDERS, [
      CatalogFlags.ContractPdfEnabled,
    ]);
    const variable = await genCatalog('B variable', addMonths(now, 1), CatalogType.TYPE_VARORDER);
    const recent = await genCatalog('C recent', subDays(now, 10), CatalogType.TYPE_VARORDER);
    const old = await genCatalog('D old', subDays(now, 40), CatalogType.TYPE_VARORDER);
    const zoe = await genMember(group, 'Zola');
    const adam = await genMember(group, 'Adam');
    return {
      group,
      zoe,
      adam,
      classicSubscription: await subscribe(classic, zoe),
      variableSubscription: await subscribe(variable, adam, zoe),
      recentSubscription: await subscribe(recent, zoe),
      oldSubscription: await subscribe(old, zoe),
    };
  };

  it('lists the current contracts of the member, including as a second member', async () => {
    const { group, zoe, classicSubscription, variableSubscription } = await genData();

    const { data, errors } = await queryMyContracts(zoe, group.id);

    expect(errors).toBeUndefined();
    expect(data.myContracts.contracts).toMatchObject([
      {
        id: variableSubscription.id,
        isConstantOrders: false,
        isHolder: false,
        user: { lastName: 'Adam' },
        user2: { lastName: 'Zola' },
        balance: -30,
      },
      {
        id: classicSubscription.id,
        isConstantOrders: true,
        contractPdfEnabled: true,
        isHolder: true,
        balance: -30,
      },
    ]);
    // les trois souscriptions dont elle est titulaire, y compris la plus ancienne
    expect(data.myContracts.balance).toBe(-90);
    expect(data.myContracts.membership).toBeNull();
  });

  it('says when the holder can still move an absence', async () => {
    const { group, zoe, adam, classicSubscription, variableSubscription } = await genData();
    const subscriptionsRepo = testHelper.app.get<Repository<CsaSubscriptionEntity>>(getRepositoryToken(CsaSubscriptionEntity));
    const catalogsRepo = testHelper.app.get<Repository<CatalogEntity>>(getRepositoryToken(CatalogEntity));
    const absences = { absencesStartDate: subMonths(now, 1), absencesEndDate: addMonths(now, 1), absentDistribsMaxNb: 2 };
    const genAbsence = async ({ catalogId }: CsaSubscriptionEntity, orderEndDate: Date) =>
      (await generators.genDistribution({ catalogIdOrEntity: catalogId, orderEndDate, date: addDays(now, 5) })).id;
    const setAbsences = ({ id }: CsaSubscriptionEntity, ids: number[]) =>
      subscriptionsRepo.update(id, { absentDistribIds: ids.join() });
    const getMovable = async (user: UserEntity) =>
      (await queryMyContracts(user, group.id)).data.myContracts.contracts.filter((c) => c.canMoveAbsences).map((c) => c.id);

    // commandes closes, même si la distribution est à venir
    const closed = await genAbsence(classicSubscription, subDays(now, 1));
    await setAbsences(classicSubscription, [closed]);
    await catalogsRepo.update(classicSubscription.catalogId, absences);
    expect(await getMovable(zoe)).toEqual([]);

    await setAbsences(classicSubscription, [closed, await genAbsence(classicSubscription, addDays(now, 1))]);
    expect(await getMovable(zoe)).toEqual([classicSubscription.id]);

    // contrat variable : pas d'absences sans minimum par distribution, et le second membre ne peut pas les déplacer
    await setAbsences(variableSubscription, [await genAbsence(variableSubscription, addDays(now, 1))]);
    await catalogsRepo.update(variableSubscription.catalogId, absences);
    expect(await getMovable(adam)).toEqual([]);
    await catalogsRepo.update(variableSubscription.catalogId, { distribMinOrdersTotal: 10 });
    expect(await getMovable(adam)).toEqual([variableSubscription.id]);
    expect(await getMovable(zoe)).toEqual([classicSubscription.id]);
  });

  it('gives the logo of the vendor, if there is one', async () => {
    const { group, zoe, classicSubscription, variableSubscription } = await genData();
    const file = await testHelper.app
      .get<Repository<FileEntity>>(getRepositoryToken(FileEntity))
      .save({ name: 'logo.png', cdate: now, data: Buffer.from('') });
    const catalog = await classicSubscription.catalog;
    await testHelper.app
      .get<Repository<VendorEntity>>(getRepositoryToken(VendorEntity))
      .update(catalog.vendorId, { imageId: file.id });

    const { contracts } = (await queryMyContracts(zoe, group.id)).data.myContracts;
    const getImage = (id: number) => contracts.find((contract) => contract.id === id).vendorImage;
    expect(getImage(classicSubscription.id)).toContain(`${file.id}`);
    expect(getImage(variableSubscription.id)).toBeNull();
  });

  it('gives the membership of the current period', async () => {
    const { group, zoe, adam } = await genData(true);
    // renouvellement au 1er janvier : la période est l'année civile
    await testHelper.app
      .get<Repository<GroupEntity>>(getRepositoryToken(GroupEntity))
      .update(group.id, { membershipRenewalDate: '2020-01-01' });
    const year = now.getFullYear();
    await testHelper.app
      .get<Repository<MembershipEntity>>(getRepositoryToken(MembershipEntity))
      .save({ userId: zoe.id, groupId: group.id, year, amount: 10, date: now });

    expect((await queryMyContracts(zoe, group.id)).data.myContracts.membership).toEqual({
      isValid: true,
      periodName: String(year),
    });
    expect((await queryMyContracts(adam, group.id)).data.myContracts.membership.isValid).toBe(false);
  });

  it('gives the contracts of a member to the managers of the members only', async () => {
    const { group, zoe, adam, classicSubscription, variableSubscription } = await genData();
    const other = await genData();
    const queryMember = (user: UserEntity | undefined, userId: number) =>
      createApolloClient(testHelper, user).query({ query: MEMBER_CONTRACTS, variables: { groupId: group.id, userId } });
    const manager = await genManager(group);

    const { data, errors } = await queryMember(manager, zoe.id);
    expect(errors).toBeUndefined();
    expect(data.memberContracts).toMatchObject(
      [variableSubscription, classicSubscription].map(({ id }) => ({ id, balance: -30 })),
    );

    for (const user of [adam, await genManager(other.group), undefined]) {
      expect((await queryMember(user, zoe.id)).errors).toHaveLength(1);
    }
    expect((await queryMember(manager, other.zoe.id)).errors).toHaveLength(1);
  });

  const queryEnded = (user: UserEntity | undefined, groupId: number, userId: number, page = 0, onlyUnbalanced?: boolean) =>
    createApolloClient(testHelper, user).query({ query: ENDED_CONTRACTS, variables: { groupId, userId, page, onlyUnbalanced } });

  it('gives the ended contracts page by page, the most recent first', async () => {
    const { group, zoe, recentSubscription, oldSubscription } = await genData();
    const catalog = await recentSubscription.catalog;
    for (let i = 0; i < 10; i++) await subscribe(catalog, zoe);
    // comptes clos : listé avec son solde, sauf avec le filtre sur les soldes
    const closedCatalog = await generators.genCatalog({
      groupIdOrdEntity: group,
      startDate: new Date('2021-01-01'),
      endDate: new Date('2021-12-31'),
    });
    const closed = await subscribe(closedCatalog, zoe);

    const first = (await queryEnded(zoe, group.id, zoe.id)).data.endedContracts;
    const second = (await queryEnded(zoe, group.id, zoe.id, 1)).data.endedContracts;

    expect(first).toMatchObject({ total: 13, pageSize: 10 });
    expect(first.contracts).toHaveLength(10);
    const unbalanced = (await queryEnded(zoe, group.id, zoe.id, 0, true)).data.endedContracts;
    expect(unbalanced.total).toBe(12);
    expect(second.total).toBe(13);
    expect(second.contracts).toMatchObject([
      { id: recentSubscription.id, balance: -30, paymentsClosed: false },
      { id: oldSubscription.id, balance: -30, paymentsClosed: false },
      { id: closed.id, balance: -30, paymentsClosed: true },
    ]);
  });

  it('keeps only the ended contracts with a balance when asked, debts and credits', async () => {
    const { group, zoe, recentSubscription, oldSubscription } = await genData();
    const catalog = await recentSubscription.catalog;
    const pay = async (subscription: CsaSubscriptionEntity, amount: number) =>
      generators.genOperation({
        amount,
        type: OperationType.Payment,
        csaSubscriptionIdOrEntity: subscription,
        userIdOrEntity: zoe,
        groupIdOrEntity: group.id,
      });
    await pay(recentSubscription, 30);
    const credit = await subscribe(catalog, zoe);
    await pay(credit, 35);

    const all = (await queryEnded(zoe, group.id, zoe.id)).data.endedContracts;
    const unbalanced = (await queryEnded(zoe, group.id, zoe.id, 0, true)).data.endedContracts;

    expect(all.total).toBe(3);
    expect(unbalanced.total).toBe(2);
    expect(unbalanced.contracts).toMatchObject([
      { id: credit.id, balance: 5 },
      { id: oldSubscription.id, balance: -30 },
    ]);
    expect((await queryEnded(zoe, group.id, zoe.id, 1, true)).data.endedContracts.contracts).toEqual([]);
  });

  it('gives the rights of the user, one line per catalog', async () => {
    const { group, zoe, recentSubscription } = await genData();
    const { id, name } = await recentSubscription.catalog;
    const manager = await generators.genUser({ lastName: 'Manager' });
    await generators.genUserGroup({
      userIdOrEntity: manager,
      groupIdOrEntity: group,
      rights: [
        { right: UserRight.members, params: null },
        { right: UserRight.catalogAdmin, params: null },
        { right: UserRight.catalogAdmin, params: [String(id)] },
        { right: UserRight.catalogAdmin, params: ['999999'] },
      ],
    });

    expect((await queryMyContracts(manager, group.id)).data.myContracts.rights).toEqual([
      { right: 'Membership', catalogId: null, catalogName: null },
      { right: 'ContractAdmin', catalogId: null, catalogName: null },
      { right: 'ContractAdmin', catalogId: id, catalogName: name },
      { right: 'ContractAdmin', catalogId: 999999, catalogName: null },
    ]);
    expect((await queryMyContracts(zoe, group.id)).data.myContracts.rights).toEqual([]);

    const vendorsRepo = testHelper.app.get<Repository<VendorEntity>>(getRepositoryToken(VendorEntity));
    await vendorsRepo.update((await recentSubscription.catalog).vendorId, { userId: zoe.id });
    expect((await queryMyContracts(zoe, group.id)).data.myContracts.rights).toContainEqual(
      { right: 'ContractAdmin', catalogId: id, catalogName: name },
    );
  });

  it('gives the PDF contract to the members and to the managers of the group only', async () => {
    const { group, zoe, recentSubscription } = await genData();
    const otherGroup = await generators.genGroup({});
    const service = testHelper.app.get(SubscriptionContractService, { strict: false });

    expect(await service.canAccess(zoe, recentSubscription)).toBe(true);
    expect(await service.canAccess(await genManager(group), recentSubscription)).toBe(true);
    expect(await service.canAccess(await genMember(group, 'Lea'), recentSubscription)).toBe(false);
    expect(await service.canAccess(await genManager(otherGroup), recentSubscription)).toBe(false);
  });

  it('says which payments the user can manage', async () => {
    const { group, zoe, recentSubscription } = await genData();
    const manager = await generators.genUser({ lastName: 'Manager' });
    await generators.genUserGroup({
      userIdOrEntity: manager,
      groupIdOrEntity: group,
      rights: [
        { right: UserRight.members, params: null },
        { right: UserRight.catalogAdmin, params: [String(recentSubscription.catalogId)] },
      ],
    });

    const getRights = async (user: UserEntity) =>
      (await queryEnded(user, group.id, zoe.id)).data.endedContracts.contracts.map((c) => c.canManagePayments);
    expect(await getRights(manager)).toEqual([true, false]);
    expect(await getRights(zoe)).toEqual([false, false]);
  });

  it('gives the ended contracts of a member to them and to the managers of the members only', async () => {
    const { group, zoe, adam } = await genData();
    const other = await genData();
    const manager = await genManager(group);

    expect((await queryEnded(manager, group.id, zoe.id)).data.endedContracts.total).toBe(2);
    for (const user of [adam, await genManager(other.group), undefined]) {
      expect((await queryEnded(user, group.id, zoe.id)).errors).toHaveLength(1);
    }
    expect((await queryEnded(manager, group.id, other.zoe.id)).errors).toHaveLength(1);
  });

  it('is reserved to the members of the group', async () => {
    const { group } = await genData();
    const other = await genData();

    for (const user of [other.zoe, undefined]) {
      expect((await queryMyContracts(user, group.id)).errors).toHaveLength(1);
    }
  });
});
