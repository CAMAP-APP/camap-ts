import { getRepositoryToken } from '@nestjs/typeorm';
import { addDays, addHours, startOfDay, subDays, subHours } from 'date-fns';
import { gql } from 'graphql-tag';
import { Repository } from 'typeorm';
import { hasFlag } from '../src/common/haxeCompat';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { VolunteerRoleEntity } from '../src/groups/entities/volunteer-role.entity';
import { UserGroupEntity } from '../src/groups/entities/user-group.entity';
import { UserRight } from '../src/groups/services/user-groups.service';
import { DistributionEntity } from '../src/shop/entities/distribution.entity';
import { UserEntity } from '../src/users/models/user.entity';
import { CatalogType } from '../src/vendors/catalog.interface';
import { CatalogEntity, CatalogFlags } from '../src/vendors/entities/catalog.entity';
import { VendorDisabledReason, VendorEntity } from '../src/vendors/entities/vendor.entity';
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
      multiDistribs { id day isParticipating orderStartDate orderEndDate }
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

const NEW_FORM = gql`
  query newCatalogForm($groupId: Int!, $vendorId: Int!, $type: CatalogType!) {
    newCatalogForm(groupId: $groupId, vendorId: $vendorId, type: $type) {
      id name type contactId usersCanOrder contractPdfEnabled stockManagement orderEndHoursBeforeDistrib
      firstDistributionDay
      members { id }
    }
  }
`;

const CREATE = gql`
  mutation createCatalog($groupId: Int!, $input: CreateCatalogInput!) {
    createCatalog(groupId: $groupId, input: $input)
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

  const baseInput = (contactId: number, firstDistribId: number | null = null) => ({
    name: 'Contrat',
    contactId,
    firstDistribId,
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
    const day = startOfDay(new Date());
    const genDistributionOn = async (date: Date) =>
      genDistribution({
        catalogIdOrEntity: catalog,
        multiDistribIdOrEntity: await genMultiDistrib({ groupIdOrEntity: group, distribStartDate: date }),
        date,
        end: addHours(date, 1),
        // customised dates: they do not match the delays of the catalog
        orderStartDate: subDays(date, 7),
        orderEndDate: subHours(date, 5),
      });
    const past = await genDistributionOn(addHours(subDays(day, 60), 18));
    const future = await genDistributionOn(addHours(addDays(day, 60), 18));
    return { group, contact, catalog, past, future, firstDistribId: past.multiDistribId };
  };

  it('closes the accounts when asked, and updates the balances of the members', async () => {
    const { group, contact, catalog, firstDistribId } = await genData();
    const member = await generators.genUser({});
    await generators.genUserGroup({ userIdOrEntity: member, groupIdOrEntity: group });
    const subscription = await generators.genCsaSubscription({ catalogIdOrEntity: catalog, userIdOrEntity: member });
    await generators.genUserOrder({
      quantity: 3,
      productPrice: 10,
      productIdOrEntity: await generators.genProduct({ catalogIdOrEntity: catalog, price: 10 }),
      userIdOrEntity: member,
      csaSubscriptionIdOrEntity: subscription,
    });
    const save = async (paymentsClosed?: boolean | null) => {
      const { errors } = await update(contact, catalog.id, { ...baseInput(contact.id, firstDistribId), paymentsClosed });
      expect(errors).toBeUndefined();
      return {
        paymentsClosed: (await catalogsRepo.findOne(catalog.id)).paymentsClosed,
        balance: (await userGroupsRepo.findOne({ userId: member.id, groupId: group.id })).balance,
      };
    };

    expect(await save(true)).toEqual({ paymentsClosed: true, balance: 0 });
    // champ absent : choix inchangé
    expect(await save()).toEqual({ paymentsClosed: true, balance: 0 });
    // même état que la clôture automatique : le choix n'est pas gardé
    expect(await save(false)).toEqual({ paymentsClosed: null, balance: -30 });
  });

  it('gives the data of the form', async () => {
    const { contact, catalog, past, future } = await genData();
    const { query } = createApolloClient(testHelper, contact);
    const { data } = await query({ query: FORM, variables: { catalogId: catalog.id } });
    expect(data.catalogForm).toMatchObject({
      contactId: contact.id,
      usersCanOrder: true,
      orderEndHoursBeforeDistrib: 48,
    });
    // the owner of the group is a member too
    expect(data.catalogForm.members.map((m: { id: number }) => m.id)).toContain(contact.id);
    expect(data.catalogForm.multiDistribs).toMatchObject([
      // the customised closing date of the catalog, not the default one of the distribution
      { id: past.multiDistribId, isParticipating: true, orderEndDate: past.orderEndDate.toISOString() },
      { id: future.multiDistribId, isParticipating: true },
    ]);
  });

  it('saves whole days, keeps the hidden options and the customised dates', async () => {
    const { contact, catalog, future, firstDistribId } = await genData();
    const { result } = await update(contact, catalog.id, {
      ...baseInput(contact.id, firstDistribId),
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
    const { contact, catalog, past, future, firstDistribId } = await genData();
    const { result } = await update(contact, catalog.id, {
      ...baseInput(contact.id, firstDistribId),
      orderEndHoursBeforeDistrib: 60,
    });
    expect(result.notices).toEqual(['DISTRIBUTIONS_ORDER_END_UPDATED']);

    const savedFuture = await distributionsRepo.findOne(future.id);
    expect(savedFuture.date.getTime() - savedFuture.orderEndDate.getTime()).toBe(60 * 60 * 60 * 1000);
    expect(savedFuture.raw_orderStartDate).toEqual(future.raw_orderStartDate);
    const savedPast = await distributionsRepo.findOne(past.id);
    expect(savedPast.raw_orderEndDate).toEqual(past.raw_orderEndDate);
  });

  it('gives the default dates of the group back to the future distributions when the delays are cleared', async () => {
    const { contact, catalog, past, future, firstDistribId } = await genData();
    const multiDistrib = await future.multiDistrib;
    const { result } = await update(contact, catalog.id, {
      ...baseInput(contact.id, firstDistribId),
      orderStartDaysBeforeDistrib: null,
      orderEndHoursBeforeDistrib: null,
    });
    expect(result.notices).toEqual(['DISTRIBUTIONS_ORDER_START_UPDATED', 'DISTRIBUTIONS_ORDER_END_UPDATED']);

    const savedFuture = await distributionsRepo.findOne(future.id);
    expect(savedFuture.raw_orderStartDate).toEqual(multiDistrib.raw_orderStartDate);
    expect(savedFuture.raw_orderEndDate).toEqual(multiDistrib.raw_orderEndDate);
    expect(savedFuture.raw_orderStartDate).not.toEqual(future.raw_orderStartDate);
    const savedPast = await distributionsRepo.findOne(past.id);
    expect(savedPast.raw_orderStartDate).toEqual(past.raw_orderStartDate);
  });

  it('closes the orders of a classic contract 72 hours before by default, and ignores the variable options', async () => {
    const { contact, catalog, firstDistribId } = await genData(CatalogType.TYPE_CONSTORDERS);
    const { result } = await update(contact, catalog.id, {
      ...baseInput(contact.id, firstDistribId),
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

  it('opens and saves a classic contract whose distributions have no opening date', async () => {
    const { contact, catalog, future, firstDistribId } = await genData(CatalogType.TYPE_CONSTORDERS);
    // camap-hx does not set this date for a classic contract: MySQL stores a zero date
    await distributionsRepo.query("UPDATE Distribution SET orderStartDate = '0000-00-00 00:00:00' WHERE catalogId = ?", [
      catalog.id,
    ]);

    const { query } = createApolloClient(testHelper, contact);
    const { data, errors } = await query({ query: FORM, variables: { catalogId: catalog.id } });
    expect(errors).toBeUndefined();
    expect(data.catalogForm.multiDistribs).toMatchObject([
      { isParticipating: true, orderStartDate: null },
      { id: future.multiDistribId, orderStartDate: null, orderEndDate: future.orderEndDate.toISOString() },
    ]);

    const { result } = await update(contact, catalog.id, {
      ...baseInput(contact.id, firstDistribId),
      orderEndHoursBeforeDistrib: 60,
    });
    expect(result.notices).toEqual(['DISTRIBUTIONS_ORDER_END_UPDATED']);
    const saved = await distributionsRepo.findOne(future.id);
    expect(saved.date.getTime() - saved.orderEndDate.getTime()).toBe(60 * 60 * 60 * 1000);
    const [{ orderStart }] = await distributionsRepo.query(
      'SELECT CAST(orderStartDate AS CHAR) AS orderStart FROM Distribution WHERE id = ?',
      [future.id],
    );
    expect(orderStart).toBe('0000-00-00 00:00:00');
  });

  it('transfers the rights to the new contact', async () => {
    const { group, contact, catalog, firstDistribId } = await genData();
    const newContact = await generators.genUser({});
    await generators.genUserGroup({
      userIdOrEntity: newContact,
      groupIdOrEntity: group,
      rights: [{ right: UserRight.messages, params: null }],
    });
    const { errors } = await update(contact, catalog.id, baseInput(newContact.id, firstDistribId));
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
    ['missing first distribution', { firstDistribId: null }],
  ])('refuses: %s', async (_, changes) => {
    const { contact, catalog, firstDistribId } = await genData();
    const { errors } = await update(contact, catalog.id, { ...baseInput(contact.id, firstDistribId), ...changes });
    expect(errors).toHaveLength(1);
    expect((await catalogsRepo.findOne(catalog.id)).name).toBe(catalog.name);
  });

  it('refuses a contact or a first distribution of another group', async () => {
    const { contact, catalog, firstDistribId } = await genData();
    const other = await genData();
    const save = (input: Record<string, unknown>) => update(contact, catalog.id, input);
    expect((await save(baseInput(contact.id, firstDistribId))).errors).toBeUndefined();
    expect((await save(baseInput(other.contact.id, firstDistribId))).errors).toHaveLength(1);
    expect((await save(baseInput(contact.id, other.firstDistribId))).errors).toHaveLength(1);
  });

  it('refuses a first distribution after one where the vendor already takes part', async () => {
    const { contact, catalog, future } = await genData();
    const { errors } = await update(contact, catalog.id, baseInput(contact.id, future.multiDistribId));
    expect(errors).toHaveLength(1);
  });

  it('is refused to the manager of another catalog of the group', async () => {
    const { group, contact, catalog, firstDistribId } = await genData();
    const otherManager = await generators.genUser({});
    await generators.genUserGroup({
      userIdOrEntity: otherManager,
      groupIdOrEntity: group,
      rights: [{ right: UserRight.catalogAdmin, params: ['999999'] }],
    });
    expect((await update(otherManager, catalog.id, baseInput(contact.id, firstDistribId))).errors).toHaveLength(1);
    const { query } = createApolloClient(testHelper, otherManager);
    const { errors } = await query({ query: FORM, variables: { catalogId: catalog.id } });
    expect(errors).toHaveLength(1);
  });

  describe('creation', () => {
    const genCreationData = async () => {
      const { genGroup, genUser, genUserGroup, genVendor } = generators;
      const group = await genGroup({});
      const admin = await genUser({});
      await genUserGroup({
        userIdOrEntity: admin,
        groupIdOrEntity: group,
        rights: [{ right: UserRight.catalogAdmin, params: null }],
      });
      const contact = await genUser({});
      await genUserGroup({ userIdOrEntity: contact, groupIdOrEntity: group });
      return { group, admin, contact, vendor: await genVendor({ name: 'Le miel des ouvrières' }) };
    };

    const createInput = (contactId: number, vendorId: number) => ({
      ...baseInput(contactId),
      vendorId,
      type: 'TYPE_VARORDER',
      distributorNum: 2,
    });

    const create = async (user: UserEntity, groupId: number, input: Record<string, unknown>) => {
      const { mutate } = createApolloClient(testHelper, user);
      const { data, errors } = await mutate({ mutation: CREATE, variables: { groupId, input } });
      return { id: data?.createCatalog as number, errors };
    };

    const queryNewForm = (user: UserEntity, groupId: number, vendorId: number) =>
      createApolloClient(testHelper, user).query({
        query: NEW_FORM,
        variables: { groupId, vendorId, type: 'TYPE_CONSTORDERS' },
      });

    it('gives the default values', async () => {
      const { group, admin, contact, vendor } = await genCreationData();
      const { data } = await queryNewForm(admin, group.id, vendor.id);
      expect(data.newCatalogForm).toMatchObject({
        id: null,
        name: 'Contrat AMAP classique - Le miel des ouvrières',
        type: 'TYPE_CONSTORDERS',
        contactId: null,
        usersCanOrder: false,
        contractPdfEnabled: true,
        stockManagement: false,
        orderEndHoursBeforeDistrib: null,
        // no distribution of the other catalogs
        firstDistributionDay: null,
      });
      expect(data.newCatalogForm.members.map((m: { id: number }) => m.id)).toContain(contact.id);
    });

    it('creates the catalog, its volunteer roles and the rights, even with existing distributions elsewhere', async () => {
      await genData();
      const { group, admin, contact, vendor } = await genCreationData();
      const vendorUser = await generators.genUser({});
      const vendorsRepo: Repository<VendorEntity> = testHelper.moduleFixture.get(getRepositoryToken(VendorEntity));
      await vendorsRepo.update(vendor.id, { userId: vendorUser.id });

      const name = 'N'.repeat(64);
      const { id, errors } = await create(admin, group.id, {
        ...createInput(contact.id, vendor.id),
        name,
        startDate: '2049-01-01',
        orderEndHoursBeforeDistrib: null,
      });
      expect(errors).toBeUndefined();

      expect(await catalogsRepo.findOne(id)).toMatchObject({
        name,
        groupId: group.id,
        vendorId: vendor.id,
        userId: contact.id,
        type: CatalogType.TYPE_VARORDER,
        distributorNum: 2,
        flags: 65,
        startDate: new Date(2049, 0, 1),
        endDate: new Date(2050, 11, 31, 23, 59, 59),
        orderEndHoursBeforeDistrib: null,
        absentDistribsMaxNb: 0,
      });

      const rolesRepo: Repository<VolunteerRoleEntity> = testHelper.moduleFixture.get(
        getRepositoryToken(VolunteerRoleEntity),
      );
      const roles = await rolesRepo.find({ where: { catalogId: id }, order: { id: 'ASC' } });
      expect(roles.map((r) => r.name)).toEqual([`Permanence ${'N'.repeat(51)} 1`, `Permanence ${'N'.repeat(51)} 2`]);
      expect(await getRights(contact, group.id)).toEqual([
        { right: 'ContractAdmin', params: [id.toString()] },
        { right: 'Messages', params: null },
        { right: 'Membership', params: null },
      ]);
      expect(await userGroupsRepo.findOne({ userId: vendorUser.id, groupId: group.id })).toBeDefined();
    });

    it('requires the first distribution only if the group has one between the dates', async () => {
      const { group, admin, contact, vendor } = await genCreationData();
      const input = createInput(contact.id, vendor.id);
      const multiDistrib = await generators.genMultiDistrib({
        groupIdOrEntity: group,
        distribStartDate: new Date(2030, 5, 1, 18),
      });
      expect((await create(admin, group.id, input)).errors).toHaveLength(1);
      expect((await create(admin, group.id, { ...input, endDate: '2030-05-31' })).errors).toBeUndefined();

      const withDistrib = { ...input, firstDistribId: multiDistrib.id };
      expect((await create(admin, group.id, { ...withDistrib, startDate: '2030-06-02' })).errors).toHaveLength(1);
      const { id } = await create(admin, group.id, { ...withDistrib, startDate: '2030-06-01' });
      expect((await catalogsRepo.findOne(id)).firstDistribId).toBe(multiDistrib.id);
    });

    it('applies 72 hours to a classic contract', async () => {
      const { group, admin, contact, vendor } = await genCreationData();
      const { id } = await create(admin, group.id, {
        ...createInput(contact.id, vendor.id),
        type: 'TYPE_CONSTORDERS',
        orderEndHoursBeforeDistrib: null,
      });
      expect(await catalogsRepo.findOne(id)).toMatchObject({
        orderEndHoursBeforeDistrib: 72,
        orderStartDaysBeforeDistrib: null,
      });
    });

    it('is refused for a disabled vendor, too many volunteers or a contact of another group', async () => {
      const { group, admin, contact, vendor } = await genCreationData();
      const disabled = await generators.genVendor({ name: 'X', disabled: VendorDisabledReason.Banned });
      const stranger = await generators.genUser({});
      const input = createInput(contact.id, vendor.id);
      const count = await catalogsRepo.count();

      expect((await queryNewForm(admin, group.id, disabled.id)).errors).toHaveLength(1);
      expect((await create(admin, group.id, { ...input, vendorId: disabled.id })).errors).toHaveLength(1);
      expect((await create(admin, group.id, { ...input, distributorNum: 21 })).errors).toHaveLength(1);
      expect((await create(admin, group.id, { ...input, contactId: stranger.id })).errors).toHaveLength(1);
      expect(await catalogsRepo.count()).toBe(count);
    });

    it('is refused to a member who only manages some catalogs', async () => {
      const { group, contact, vendor } = await genCreationData();
      await userGroupsRepo.update(
        { userId: contact.id, groupId: group.id },
        { rights: [{ right: UserRight.catalogAdmin, params: ['1'] }] },
      );
      expect((await create(contact, group.id, createInput(contact.id, vendor.id))).errors).toHaveLength(1);
      expect((await queryNewForm(contact, group.id, vendor.id)).errors).toHaveLength(1);
    });
  });
});
