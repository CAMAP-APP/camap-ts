import { GraphQLSchemaHost } from '@nestjs/graphql';
import { readdirSync, readFileSync } from 'fs';
import { GraphQLField } from 'graphql';
import { join } from 'path';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GroupEntity } from '../src/groups/entities/group.entity';
import { VendorEntity } from '../src/vendors/entities/vendor.entity';
import { AccessContext, describeAccess } from './access';
import { CALLED_BY_OTHER_TESTS, NEVER_CALLED } from './operations-before-access-rule';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

const PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const readE2eTests = (): string =>
  readdirSync(__dirname)
    .filter((file) => file.endsWith('.e2e-spec.ts'))
    .map((file) => readFileSync(join(__dirname, file), 'utf8'))
    .join('\n');

describe('Access to the GraphQL operations (e2e)', () => {
  let helper: TestContextHelper;

  beforeAll(async () => {
    helper = await initTestApp();
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  describe('every operation has an access test', () => {
    const tests = readE2eTests();
    const withAccessTest = [...tests.matchAll(/describeAccess\(\s*'(\w+)'/g)].map(
      ([, operation]) => operation,
    );
    const beforeRule = [...CALLED_BY_OTHER_TESTS, ...NEVER_CALLED];

    const getOperations = (): GraphQLField<unknown, unknown>[] => {
      const { schema } = helper.app.get(GraphQLSchemaHost);
      return [schema.getQueryType(), schema.getMutationType()].flatMap((type) =>
        Object.values(type.getFields()),
      );
    };

    // Fails for a new query or mutation: add a `describeAccess` (test/access.ts) for it
    it('requires describeAccess for the new operations', () => {
      const known = new Set([...withAccessTest, ...beforeRule]);
      const missing = getOperations()
        .map(({ name }) => name)
        .filter((name) => !known.has(name));
      expect(missing).toEqual([]);
    });

    it('keeps the list of the older operations up to date', () => {
      const names = new Set(getOperations().map(({ name }) => name));
      const removed = beforeRule.filter((name) => !names.has(name));
      const nowTested = beforeRule.filter((name) => withAccessTest.includes(name));
      expect({ removed, nowTested }).toEqual({ removed: [], nowTested: [] });
    });

    it('still calls the operations covered by the other tests', () => {
      const noLongerCalled = getOperations()
        .filter(({ name }) => CALLED_BY_OTHER_TESTS.includes(name))
        .filter(
          ({ name, args }) =>
            !new RegExp(`\\b${name}\\s*${args.length ? '\\(' : '[({]'}`).test(tests),
        )
        .map(({ name }) => name);
      expect(noLongerCalled).toEqual([]);
    });
  });

  describeAccess('getMessagesForGroup', () => helper, {
    query: 'query($groupId: Int!) { getMessagesForGroup(groupId: $groupId) { id } }',
    variables: ({ group }) => ({ groupId: group.id }),
    managerRight: 'Messages',
    allowed: ['manager', 'superAdmin'],
  });

  describeAccess('setGroupImage', () => helper, {
    query: `mutation($groupId: Int!, $image: String!) {
      setGroupImage(
        groupId: $groupId, base64EncodedImage: $image, mimeType: "image/png", fileName: "a.png", maxWidth: 10
      ) { id }
    }`,
    variables: ({ group }) => ({ groupId: group.id, image: PIXEL }),
    allowed: ['manager', 'superAdmin'],
    expectUnchanged: async ({ helper: { app }, group }) => {
      const groups = app.get<Repository<GroupEntity>>(getRepositoryToken(GroupEntity));
      expect((await groups.findOne(group.id)).imageId).toBe(group.imageId);
    },
  });

  describe('vendor without owner, with a catalog in the group', () => {
    let vendor: VendorEntity;

    const genVendorOfGroup = async ({ generators, group }: AccessContext) => {
      vendor = await generators.genVendor({ name: 'Ferme', city: 'Nantes' });
      await generators.genCatalog({ groupIdOrdEntity: group, vendorIdOrdEntity: vendor });
      return { vendorId: vendor.id };
    };
    const expectSameVendor = async ({ helper: { app } }: AccessContext) => {
      const vendors = app.get<Repository<VendorEntity>>(getRepositoryToken(VendorEntity));
      const { name, city, imageId } = await vendors.findOne(vendor.id);
      expect({ name, city, imageId }).toEqual({ name: 'Ferme', city: 'Nantes', imageId: null });
    };

    // public page of the vendor, for every account
    describeAccess('vendor', () => helper, {
      query: 'query($vendorId: Int!) { vendor(id: $vendorId) { id name } }',
      variables: genVendorOfGroup,
      allowed: ['member', 'manager', 'managerOfAnotherGroup', 'superAdmin'],
    });

    describeAccess('updateVendor', () => helper, {
      // a point on the map: no address search
      query: `mutation($vendorId: Int!, $email: String!) {
        updateVendor(
          vendorId: $vendorId, email: $email, name: "Autre", city: "Rennes", zipCode: "35000",
          companyNumber: "73282932000074", country: "FR", lat: 48.1, lng: -1.6
        ) { id }
      }`,
      variables: async (context) => ({
        ...(await genVendorOfGroup(context)),
        email: vendor.email,
      }),
      managerRight: 'ContractAdmin',
      allowed: ['manager', 'superAdmin'],
      expectUnchanged: expectSameVendor,
    });

    describeAccess('setVendorImage', () => helper, {
      query: `mutation($vendorId: Int!, $image: String!) {
        setVendorImage(
          vendorId: $vendorId, base64EncodedImage: $image, mimeType: "image/png", fileName: "a.png", maxWidth: 10
        ) { id }
      }`,
      variables: async (context) => ({ ...(await genVendorOfGroup(context)), image: PIXEL }),
      managerRight: 'ContractAdmin',
      allowed: ['manager', 'superAdmin'],
      expectUnchanged: expectSameVendor,
    });
  });
});
