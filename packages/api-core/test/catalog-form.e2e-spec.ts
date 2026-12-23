import { getRepositoryToken } from '@nestjs/typeorm';
import { addDays, addHours, startOfDay, subDays, subHours } from 'date-fns';
import { gql } from 'graphql-tag';
import { Repository } from 'typeorm';
import { hasFlag } from '../src/common/haxeCompat';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { UserGroupEntity } from '../src/groups/entities/user-group.entity';
import { UserRight } from '../src/groups/services/user-groups.service';
import { DistributionEntity } from '../src/shop/entities/distribution.entity';
import { UserEntity } from '../src/users/models/user.entity';
import { CatalogType } from '../src/vendors/catalog.interface';
import { CatalogEntity, CatalogFlags } from '../src/vendors/entities/catalog.entity';
import { closeTestApp, createApolloClient, initTestApp, TestContextHelper } from './utils';

const FORM = gql`
  query catalogForm($catalogId: Int!) {
    catalogForm(catalogId: $catalogId) {
      startDate
      endDate
      contactId
      usersCanOrder
      orderEndHoursBeforeDistrib
      firstDistributionDay
      members { id }
      multiDistribs { id day }
    }
  }
`;

const UPDATE = gql`
  mutation updateCatalog($catalogId: Int!, $input: UpdateCatalogInput!) {
    updateCatalog(catalogId: $catalogId, input: $input) {
      notices
      catalog { startDate endDate orderEndHoursBeforeDistrib }
    }
  }
`;

describe('Catalog form (e2e)', () => {
  let testHelper: TestContextHelper;
  let generators: DatasetGenerators;
  let catalogsRepo: Repository<CatalogEntity>;
  let distributionsRepo: Repository<DistributionEntity>;
  let userGroupsRepo: Repository<UserGroupEntity>;

  beforeAll(async () => {
    testHelper = await initTestApp();
    generators = await testHelper.getGenerators();
    catalogsRepo = testHelper.moduleFixture.get(getRepositoryToken(CatalogEntity));
    distributionsRepo = testHelper.moduleFixture.get(getRepositoryToken(DistributionEntity));
    userGroupsRepo = testHelper.moduleFixture.get(getRepositoryToken(UserGroupEntity));
  });

  afterAll(async () => {
    await closeTestApp(testHelper);
  });

  const update = async (user: UserEntity, catalogId: number, input: Record<string, unknown>) => {
    const { mutate } = createApolloClient(testHelper, user);
    const { data, errors } = await mutate({ mutation: UPDATE, variables: { catalogId, input } });
    return { result: data?.updateCatalog, errors };
  };

  const getRights = async (user: UserEntity, groupId: number) =>
    (await userGroupsRepo.findOne({ userId: user.id, groupId })).rights;

  const baseInput = (contactId: number) => ({
    name: 'Contrat',
    contactId,
    startDate: '2020-01-01',
    endDate: '2050-12-31',
    usersCanOrder: true,
    stockManagement: false,
    displayPricesOnGroupPage: false,
    notifyVendorOnOrderEnd: false,
    notifyContactOnOrderEnd: false,
    contractPdfEnabled: true,
    orderStartDaysBeforeDistrib: 30,
    orderEndHoursBeforeDistrib: 48,
    distribMinOrdersTotal: 0,
    catalogMinOrdersTotal: 0,
  });

  /** A catalog managed by its contact only, with a past and a future distribution */
  const genData = async (type = CatalogType.TYPE_VARORDER) => {
    const { genGroup, genUser, genCatalog, genDistribution, genUserGroup, genMultiDistrib } = generators;
    const group = await genGroup({});
    const contact = await genUser({});
    const catalog = await genCatalog({
      groupIdOrdEntity: group,
      contactIdOrEntity: contact,
      type,
      flags: [CatalogFlags.UsersCanOrder, CatalogFlags.PercentageOnOrders, CatalogFlags.NotifyVendorOnOrderEnd],
      orderStartDaysBeforeDistrib: 30,
      orderEndHoursBeforeDistrib: 48,
      absentDistribsMaxNb: 2,
    });
    await genUserGroup({
      userIdOrEntity: contact,
      groupIdOrEntity: group,
      rights: [{ right: UserRight.catalogAdmin, params: [catalog.id.toString()] }],
    });
    const multiDistrib = await genMultiDistrib({ groupIdOrEntity: group });
    const day = startOfDay(new Date());
    const genDistributionOn = (date: Date) =>
      genDistribution({
        catalogIdOrEntity: catalog,
        multiDistribIdOrEntity: multiDistrib,
        date,
        end: addHours(date, 1),
        // customised dates: they do not match the delays of the catalog
        orderStartDate: subDays(date, 7),
        orderEndDate: subHours(date, 5),
      });
    const past = await genDistributionOn(addHours(subDays(day, 60), 18));
    const future = await genDistributionOn(addHours(addDays(day, 60), 18));
    return { group, contact, catalog, multiDistrib, past, future };
  };

  it('gives the data of the form', async () => {
    const { contact, catalog, multiDistrib } = await genData();
    const { query } = createApolloClient(testHelper, contact);
    const { data } = await query({ query: FORM, variables: { catalogId: catalog.id } });
    expect(data.catalogForm).toMatchObject({
      contactId: contact.id,
      usersCanOrder: true,
      orderEndHoursBeforeDistrib: 48,
    });
    // the owner of the group is a member too
    expect(data.catalogForm.members.map((m: { id: number }) => m.id)).toContain(contact.id);
    expect(data.catalogForm.multiDistribs.map((md: { id: number }) => md.id)).toEqual([multiDistrib.id]);
  });

  it('saves whole days, keeps the hidden options and the customised dates', async () => {
    const { contact, catalog, future } = await genData();
    const { result } = await update(contact, catalog.id, {
      ...baseInput(contact.id),
      name: '  Nouveau nom ',
      usersCanOrder: false,
      description: '',
    });
    expect(result.notices).toEqual([]);
    expect(result.catalog).toMatchObject({ startDate: '2020-01-01', endDate: '2050-12-31' });

    const saved = await catalogsRepo.findOne(catalog.id);
    expect(saved.name).toBe('Nouveau nom');
    expect(saved.startDate).toEqual(new Date(2020, 0, 1, 0, 0, 0));
    expect(saved.endDate).toEqual(new Date(2050, 11, 31, 23, 59, 59));
    expect(saved.absentDistribsMaxNb).toBe(0);
    expect(saved.description).toBeNull();
    expect(hasFlag(CatalogFlags.UsersCanOrder, saved.flags)).toBe(false);
    expect(hasFlag(CatalogFlags.ContractPdfEnabled, saved.flags)).toBe(true);
    expect(hasFlag(CatalogFlags.PercentageOnOrders, saved.flags)).toBe(true);
    // not editable for a variable contract
    expect(hasFlag(CatalogFlags.NotifyVendorOnOrderEnd, saved.flags)).toBe(true);

    const distribution = await distributionsRepo.findOne(future.id);
    expect(distribution.raw_orderEndDate).toEqual(future.raw_orderEndDate);
    expect(distribution.raw_orderStartDate).toEqual(future.raw_orderStartDate);
  });

  it('applies a new closing delay to the future distributions only', async () => {
    const { contact, catalog, past, future } = await genData();
    const { result } = await update(contact, catalog.id, {
      ...baseInput(contact.id),
      orderEndHoursBeforeDistrib: 60,
    });
    expect(result.notices).toEqual(['DISTRIBUTIONS_ORDER_END_UPDATED']);

    const savedFuture = await distributionsRepo.findOne(future.id);
    expect(savedFuture.date.getTime() - savedFuture.orderEndDate.getTime()).toBe(60 * 60 * 60 * 1000);
    expect(savedFuture.raw_orderStartDate).toEqual(future.raw_orderStartDate);
    const savedPast = await distributionsRepo.findOne(past.id);
    expect(savedPast.raw_orderEndDate).toEqual(past.raw_orderEndDate);
  });

  it('closes the orders of a classic contract 72 hours before by default, and ignores the variable options', async () => {
    const { contact, catalog } = await genData(CatalogType.TYPE_CONSTORDERS);
    const { result } = await update(contact, catalog.id, {
      ...baseInput(contact.id),
      orderEndHoursBeforeDistrib: null,
      orderStartDaysBeforeDistrib: 5,
    });
    expect(result.notices).toEqual(['DEFAULT_ORDER_END_APPLIED', 'DISTRIBUTIONS_ORDER_END_UPDATED']);
    const saved = await catalogsRepo.findOne(catalog.id);
    expect(saved.orderEndHoursBeforeDistrib).toBe(72);
    expect(saved.orderStartDaysBeforeDistrib).toBe(30);
    expect(saved.absentDistribsMaxNb).toBe(2);
    expect(hasFlag(CatalogFlags.NotifyVendorOnOrderEnd, saved.flags)).toBe(false);
  });

  it('transfers the rights to the new contact', async () => {
    const { group, contact, catalog } = await genData();
    const newContact = await generators.genUser({});
    await generators.genUserGroup({
      userIdOrEntity: newContact,
      groupIdOrEntity: group,
      rights: [{ right: UserRight.messages, params: null }],
    });
    const { errors } = await update(contact, catalog.id, baseInput(newContact.id));
    expect(errors).toBeUndefined();
    expect(await getRights(newContact, group.id)).toEqual([
      { right: 'Messages', params: null },
      { right: 'ContractAdmin', params: [catalog.id.toString()] },
      { right: 'Membership', params: null },
    ]);
    expect(await getRights(contact, group.id)).toEqual([]);
  });

  it.each([
    ['distributions before the start', { startDate: '2049-01-01' }],
    ['distributions after the end', { endDate: '2020-01-02' }],
    ['start after the end', { startDate: '2051-01-01' }],
    ['date that does not exist', { startDate: '2020-02-31' }],
    ['opening at zero', { orderStartDaysBeforeDistrib: 0 }],
    ['negative closing', { orderEndHoursBeforeDistrib: -1 }],
    ['empty name', { name: ' ' }],
  ])('refuses: %s', async (_, changes) => {
    const { contact, catalog } = await genData();
    const { errors } = await update(contact, catalog.id, { ...baseInput(contact.id), ...changes });
    expect(errors).toHaveLength(1);
    expect((await catalogsRepo.findOne(catalog.id)).name).toBe(catalog.name);
  });

  it('refuses a contact or a first distribution of another group', async () => {
    const { contact, catalog } = await genData();
    const other = await genData();
    expect((await update(contact, catalog.id, baseInput(other.contact.id))).errors).toHaveLength(1);
    const input = { ...baseInput(contact.id), firstDistribId: other.multiDistrib.id };
    expect((await update(contact, catalog.id, input)).errors).toHaveLength(1);
  });

  it('is refused to the manager of another catalog of the group', async () => {
    const { group, contact, catalog } = await genData();
    const otherManager = await generators.genUser({});
    await generators.genUserGroup({
      userIdOrEntity: otherManager,
      groupIdOrEntity: group,
      rights: [{ right: UserRight.catalogAdmin, params: ['999999'] }],
    });
    expect((await update(otherManager, catalog.id, baseInput(contact.id))).errors).toHaveLength(1);
    const { query } = createApolloClient(testHelper, otherManager);
    const { errors } = await query({ query: FORM, variables: { catalogId: catalog.id } });
    expect(errors).toHaveLength(1);
  });
});
