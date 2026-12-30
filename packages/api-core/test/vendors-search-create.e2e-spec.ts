import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { GeocodingResult } from '../src/geocoding/geocoding.interfaces';
import { GeocodingService } from '../src/geocoding/geocoding.service';
import { GroupEntity } from '../src/groups/entities/group.entity';
import { UserEntity } from '../src/users/models/user.entity';
import { VendorDisabledReason, VendorEntity } from '../src/vendors/entities/vendor.entity';
import { CreateVendorResult } from '../src/vendors/types/create-vendor-result.type';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

const searchVendorsQuery = `query($groupId: Int!, $search: String, $profession: Int) {
  searchVendors(groupId: $groupId, search: $search, profession: $profession) {
    id name city zipCode image disabled
  }
}`;

const createVendorMutation = `mutation($groupId: Int!, $input: CreateVendorInput!) {
  createVendor(groupId: $groupId, input: $input) {
    vendorId
    duplicate { field vendor { id name disabled } }
    addressProblem
  }
}`;

const SIRET = '73282932000074';
const SPACED_SIRET = '732 829 320 00074';
const NANTES = { lat: 47.22, lng: -1.55 };
const RENNES = { lat: 48.11, lng: -1.68 };
const BEEKEEPER = 1;
const BREWER = 9;

describe('Vendors search and creation (e2e)', () => {
  let helper: TestContextHelper;
  let generators: DatasetGenerators;
  let vendorsRepo: Repository<VendorEntity>;
  let group: GroupEntity;
  let catalogsAdmin: UserEntity;
  let geocode: jest.SpyInstance<Promise<GeocodingResult>>;

  beforeAll(async () => {
    helper = await initTestApp();
    generators = await helper.getGenerators();
    vendorsRepo = helper.app.get<Repository<VendorEntity>>(getRepositoryToken(VendorEntity));
    // never calls the real providers
    geocode = jest.spyOn(helper.app.get(GeocodingService), 'geocodeOrTown');
    group = await generators.genGroup({});
    await generators.genPlace({ groupIdOrEntity: group, ...NANTES });
    catalogsAdmin = await memberWithRights([{ right: 'ContractAdmin', params: null }]);
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  beforeEach(async () => {
    await vendorsRepo.delete({});
    geocode.mockReset();
    geocode.mockResolvedValue({ status: 'found', ...NANTES });
  });

  const memberWithRights = async (rights: Array<{ right: string; params: string[] | null }>) => {
    const user = await generators.genUser({ rights: [] });
    await generators.genUserGroup({ userIdOrEntity: user, groupIdOrEntity: group, rights });
    return user;
  };

  const genVendor = async (name: string, properties: Partial<VendorEntity> = {}) => {
    const vendor = await generators.genVendor({ name, city: 'Orvault', zipCode: '44700' });
    return vendorsRepo.save(Object.assign(vendor, properties));
  };

  describe('searchVendors', () => {
    const search = async (text: string | null, profession: number | null = null) => {
      const { data, errors } = await helper.createApolloClient(catalogsAdmin).query<{
        searchVendors: Array<{ id: number; name: string; disabled: string | null }>;
      }>({
        query: searchVendorsQuery,
        variables: { groupId: group.id, search: text, profession },
      });
      expect(errors).toBeUndefined();
      return data.searchVendors;
    };
    const searchNames = async (text: string | null, profession: number | null = null) =>
      (await search(text, profession)).map(({ name }) => name);

    it('finds first the vendor without coordinates among many partial matches', async () => {
      for (let i = 0; i < 35; i += 1) {
        await genVendor(`Ferme des champs ${i}`, NANTES);
        await genVendor(`Miel numéro ${i}`, NANTES);
      }
      await genVendor('Le Miel des Ouvrières', { lat: null, lng: null });

      const names = await searchNames('Le miel des ouvrières');
      expect(names).toHaveLength(30);
      expect(names[0]).toBe('Le Miel des Ouvrières');
      // « des » alone is not a match
      expect(names.some((name) => name.startsWith('Ferme des champs'))).toBe(false);
    });

    it('ignores accents and case', async () => {
      await genVendor('Le Miel des Ouvrières');
      expect(await searchNames('OUVRIERES')).toEqual(['Le Miel des Ouvrières']);
    });

    it('sorts equivalent matches by distance, vendors without coordinates last', async () => {
      await genVendor('Miel A', { lat: null, lng: null });
      await genVendor('Miel B', RENNES);
      await genVendor('Miel C', NANTES);
      expect(await searchNames('miel')).toEqual(['Miel C', 'Miel B', 'Miel A']);
    });

    it('searches by farmer name, city and zip code', async () => {
      await genVendor('Ferme A', { peopleName: 'Camille Martin' });
      await genVendor('Ferme B', { city: 'Montbert', zipCode: '44140' });
      expect(await searchNames('martin')).toEqual(['Ferme A']);
      expect(await searchNames('montbert')).toEqual(['Ferme B']);
      expect(await searchNames('44140')).toEqual(['Ferme B']);
    });

    it('searches by SIRET or SIREN whatever the separators and the profession', async () => {
      await genVendor('Avec espaces', { companyNumber: SPACED_SIRET, profession: BREWER });
      await genVendor('Autre', { companyNumber: '89480543100026' });
      expect(await searchNames(SIRET, BEEKEEPER)).toEqual(['Avec espaces']);
      expect(await searchNames(SPACED_SIRET)).toEqual(['Avec espaces']);
      expect(await searchNames('732829320')).toEqual(['Avec espaces']);
    });

    it('does not search the digits of an incomplete SIRET in the zip codes', async () => {
      await genVendor('Avec SIRET', { companyNumber: '92241515300019', zipCode: '41500' });
      await genVendor('Sans SIRET', { zipCode: '44000' });
      expect(await searchNames('922 415 153 00019')).toEqual(['Avec SIRET']);
      expect(await searchNames('922 415 153 0001')).toEqual([]);
      expect(await searchNames('922 415 153 000')).toEqual([]);
      expect(await searchNames('922 415 153 000', BEEKEEPER)).toEqual([]);
      expect(await searchNames('44000')).toEqual(['Sans SIRET']);
    });

    it('filters by profession but keeps the vendors whose profession is unknown', async () => {
      await genVendor('Miel apiculteur', { profession: BEEKEEPER });
      await genVendor('Miel secondaire', { profession: BREWER, production2: BEEKEEPER });
      await genVendor('Miel brasseur', { profession: BREWER });
      await genVendor('Miel inconnu');
      expect(await searchNames('miel', BEEKEEPER)).toEqual([
        'Miel apiculteur',
        'Miel inconnu',
        'Miel secondaire',
      ]);
      expect(await searchNames(null, BEEKEEPER)).toEqual(['Miel apiculteur', 'Miel secondaire']);
    });

    it('takes special characters literally and returns nothing without criteria', async () => {
      await genVendor('Ferme A');
      expect(await searchNames('%')).toEqual([]);
      expect(await searchNames('_')).toEqual([]);
      expect(await searchNames(`"' XOR 99=99 --`)).toEqual([]);
      expect(await searchNames('')).toEqual([]);
    });

    it('returns disabled vendors with their reason', async () => {
      await genVendor('Miel', { raw_disabled: VendorDisabledReason.Inactive });
      expect((await search('miel'))[0].disabled).toBe('Inactive');
    });
  });

  describe('createVendor', () => {
    const input = {
      name: 'Nouvelle ferme',
      email: 'nouvelle@ferme.test',
      showEmail: true,
      showPhone: false,
      address1: '1 rue du Test',
      zipCode: '44700',
      city: 'Orvault',
      country: 'FR',
      companyNumber: SPACED_SIRET,
      profession: BEEKEEPER,
      linkUrl: 'ferme.test',
    };
    const create = (overrides: Partial<Record<keyof typeof input | 'lat' | 'lng' | 'longDesc', unknown>> = {}) =>
      helper.createApolloClient(catalogsAdmin).mutate<{ createVendor: CreateVendorResult }>({
        mutation: createVendorMutation,
        variables: { groupId: group.id, input: { ...input, ...overrides } },
      });

    it('creates the vendor', async () => {
      const { data, errors } = await create({ email: ' nouvelle@ferme.test ' });
      expect(errors).toBeUndefined();
      expect(data.createVendor.duplicate).toBeNull();

      const vendor = await vendorsRepo.findOne(data.createVendor.vendorId);
      expect(vendor).toMatchObject({
        name: input.name,
        email: input.email,
        companyNumber: SIRET,
        linkUrl: 'http://ferme.test',
        profession: BEEKEEPER,
        raw_disabled: null,
        userId: null,
        ...NANTES,
      });
      expect(vendor.cdate).toBeInstanceOf(Date);
      expect(geocode).toHaveBeenCalledWith(
        expect.objectContaining({ address1: '1 rue du Test', zipCode: '44700', city: 'Orvault', country: 'FR' }),
      );
    });

    it('keeps the point placed on the map and the long description', async () => {
      const values = { ...RENNES, longDesc: 'Miel de printemps' };
      const { data } = await create(values);
      expect(geocode).not.toHaveBeenCalled();
      expect(await vendorsRepo.findOne(data.createVendor.vendorId)).toMatchObject(values);
    });

    it('accepts an address whose town only is found', async () => {
      geocode.mockResolvedValue({ status: 'approximate', ...RENNES });
      const { data } = await create();
      expect(await vendorsRepo.findOne(data.createVendor.vendorId)).toMatchObject(RENNES);
    });

    it.each([
      ['notFound', 'NOT_FOUND'],
      ['unavailable', 'UNAVAILABLE'],
    ] as const)('creates nothing when the address is %s', async (status, addressProblem) => {
      geocode.mockResolvedValue({ status });
      const { data, errors } = await create();
      expect(errors).toBeUndefined();
      expect(data.createVendor).toMatchObject({ vendorId: null, duplicate: null, addressProblem });
      expect(await vendorsRepo.count()).toBe(0);
    });

    const expectDuplicate = async (
      existing: VendorEntity,
      field: string,
      overrides: Parameters<typeof create>[0] = {},
    ) => {
      const { data, errors } = await create(overrides);
      expect(errors).toBeUndefined();
      expect(data.createVendor.vendorId).toBeNull();
      expect(data.createVendor.duplicate).toMatchObject({ field, vendor: { id: existing.id } });
      expect(await vendorsRepo.count()).toBe(1);
    };

    it('refuses an email already used, whatever its case', async () => {
      const existing = await genVendor('Existant', { email: 'Nouvelle@Ferme.test' });
      await expectDuplicate(existing, 'EMAIL');
    });

    it.each([SIRET, SPACED_SIRET, '732.829.320-00074'])(
      'refuses a SIRET already used, stored as %s',
      async (companyNumber) => {
        const existing = await genVendor('Existant', { companyNumber });
        await expectDuplicate(existing, 'COMPANY_NUMBER', { companyNumber: SIRET });
      },
    );

    it('refuses the SIRET of a disabled vendor', async () => {
      const existing = await genVendor('Existant', {
        companyNumber: SIRET,
        raw_disabled: VendorDisabledReason.Banned,
      });
      await expectDuplicate(existing, 'COMPANY_NUMBER');
    });

    it('refuses the company number of a foreign vendor', async () => {
      const existing = await genVendor('Existant', { companyNumber: 'BE0123456789', country: 'BE' });
      await expectDuplicate(existing, 'COMPANY_NUMBER', { country: 'BE', companyNumber: 'BE 0123.456.789' });
    });

    it.each([
      ['invalid SIRET', { companyNumber: '73282932000075' }],
      ['SIREN instead of SIRET', { companyNumber: '732829320' }],
      ['invalid email', { email: 'nouvelle' }],
      ['blank name', { name: '  ' }],
      ['too long city', { city: 'x'.repeat(26) }],
    ])('refuses: %s', async (_, overrides) => {
      const { errors } = await create(overrides);
      expect(errors).toHaveLength(1);
      expect(await vendorsRepo.count()).toBe(0);
    });
  });

  describe('access', () => {
    const run = async (user: UserEntity | undefined) => {
      const client = helper.createApolloClient(user);
      const searched = await client.query({
        query: searchVendorsQuery,
        variables: { groupId: group.id, search: 'miel' },
      });
      const created = await client.mutate({
        mutation: createVendorMutation,
        variables: {
          groupId: group.id,
          input: {
            name: 'Ferme',
            email: 'ferme@ferme.test',
            showEmail: true,
            showPhone: true,
            zipCode: '44700',
            city: 'Orvault',
            country: 'FR',
            companyNumber: SIRET,
            profession: BEEKEEPER,
          },
        },
      });
      return [searched, created];
    };

    it.each([
      ['a visitor', async () => undefined],
      ['a member', () => memberWithRights([])],
      ['the manager of one catalog', () => memberWithRights([{ right: 'ContractAdmin', params: ['1'] }])],
      ['the manager of the members', () => memberWithRights([{ right: 'Membership', params: null }])],
    ])('is denied to %s', async (_, getUser) => {
      for (const { errors } of await run(await getUser())) expect(errors).toHaveLength(1);
      expect(await vendorsRepo.count()).toBe(0);
    });

    it('is granted to a super admin', async () => {
      const superAdmin = await generators.genUser({});
      await helper.app
        .get<Repository<UserEntity>>(getRepositoryToken(UserEntity))
        .update(superAdmin.id, { rights: 1 });
      superAdmin.rights = 1;
      for (const { errors } of await run(superAdmin)) expect(errors).toBeUndefined();
    });
  });
});
