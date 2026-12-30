import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { GeocodingResult } from '../src/geocoding/geocoding.interfaces';
import { GeocodingService } from '../src/geocoding/geocoding.service';
import { GroupEntity } from '../src/groups/entities/group.entity';
import { PlaceEntity } from '../src/places/models/place.entity';
import {
  DistributionCycleEntity,
  DistributionCycleType,
} from '../src/shop/entities/distribution-cycle.entity';
import { DistributionEntity } from '../src/shop/entities/distribution.entity';
import { MultiDistribEntity } from '../src/shop/entities/multi-distrib.entity';
import { UserEntity } from '../src/users/models/user.entity';
import { AccessContext, AccessProfile, describeAccess } from './access';
import * as reference from './reference/places.hx.json';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

const FIELDS = 'id name address1 address2 zipCode city country lat lng isDeletable distributionsCount upcomingDistributionsCount';
const GROUP_PLACES = `query($groupId: Int!) { groupPlaces(groupId: $groupId) { ${FIELDS} } }`;
const LOCATE = `query($address: PlaceAddressInput!) {
  locateAddress(address: $address) { location lat lng }
}`;
const CREATE = `mutation($groupId: Int!, $input: PlaceInput!) {
  createPlace(groupId: $groupId, input: $input) { location place { ${FIELDS} } }
}`;
const UPDATE = `mutation($id: Int!, $input: PlaceInput!) {
  updatePlace(id: $id, input: $input) { location place { ${FIELDS} } }
}`;
const DELETE = 'mutation($id: Int!) { deletePlace(id: $id) }';
const MOVE_AND_DELETE =
  'mutation($id: Int!, $to: Int!) { deletePlace(id: $id, moveToPlaceId: $to) }';

const ADDRESS = {
  address1: '1 rue de la Paix',
  address2: null,
  zipCode: '44000',
  city: 'Nantes',
  country: 'FR',
};
const INPUT = { name: 'Salle', ...ADDRESS };
const NANTES = { lat: 47.2184, lng: -1.5536 };
const CAYENNE = { lat: 4.9224, lng: -52.3135 };

const ADMINISTRATORS: AccessProfile[] = ['manager', 'superAdmin'];
const LOGGED_IN: AccessProfile[] = [
  'member',
  'manager',
  'managerOfAnotherGroup',
  'superAdmin',
];

type HxInput = Record<keyof typeof INPUT | 'lat' | 'lng', string>;

describe('Places of a group (e2e)', () => {
  let helper: TestContextHelper;
  let generators: DatasetGenerators;
  let placesRepo: Repository<PlaceEntity>;
  let group: GroupEntity;
  let admin: UserEntity;
  let geocode: jest.SpyInstance<Promise<GeocodingResult>>;

  const repository = <T>(entity: new () => T) =>
    helper.app.get<Repository<T>>(getRepositoryToken(entity));

  const send = (query: string, variables: Record<string, unknown>) =>
    helper.createApolloClient(admin).query({ query, variables });

  const expectSaved = async (query: string, variables: Record<string, unknown>) => {
    const { data, errors } = await send(query, variables);
    expect(errors).toBeUndefined();
    return (data.createPlace ?? data.updatePlace) as {
      location: string;
      place: PlaceEntity & { isDeletable: boolean };
    };
  };

  const genPlace = (values: Partial<PlaceEntity> = {}) =>
    placesRepo.save({ ...INPUT, ...NANTES, groupId: group.id, ...values });

  const countPlaces = () => placesRepo.count({ groupId: group.id });

  beforeAll(async () => {
    helper = await initTestApp();
    generators = await helper.getGenerators();
    placesRepo = repository(PlaceEntity);
    // never calls the real providers
    geocode = jest.spyOn(helper.app.get(GeocodingService), 'geocode');
    group = await generators.genGroup({});
    admin = await generators.genUser({ rights: [] });
    await generators.genUserGroup({
      userIdOrEntity: admin,
      groupIdOrEntity: group,
      rights: [{ right: 'GroupAdmin' }],
    });
    // as the reference: a group without place
    await placesRepo.delete({ groupId: group.id });
  });

  beforeEach(() => {
    geocode.mockReset();
    geocode.mockResolvedValue({ status: 'unavailable' });
  });

  afterEach(async () => {
    await placesRepo.delete({ groupId: group.id });
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  describe('access', () => {
    const genGroupPlace = async (context: AccessContext) =>
      (await context.generators.genPlace({ groupIdOrEntity: context.group })).id;
    const getPlaces = async ({ group: { id } }: AccessContext) =>
      placesRepo.find({ where: { groupId: id }, order: { id: 'ASC' } });
    const expectNoCreatedOrUpdatedPlace = async (context: AccessContext) => {
      const places = await getPlaces(context);
      expect(places.length).toBeGreaterThan(0);
      expect(places.map(({ name }) => name)).not.toContain(INPUT.name);
    };

    describeAccess('groupPlaces', () => helper, {
      query: GROUP_PLACES,
      variables: ({ group: { id } }) => ({ groupId: id }),
      allowed: ADMINISTRATORS,
    });
    describeAccess('locateAddress', () => helper, {
      query: LOCATE,
      variables: () => ({ address: ADDRESS }),
      allowed: LOGGED_IN,
      expectUnchanged: async () => expect(geocode).not.toHaveBeenCalled(),
    });
    describeAccess('createPlace', () => helper, {
      query: CREATE,
      variables: ({ group: { id } }) => ({ groupId: id, input: INPUT }),
      allowed: ADMINISTRATORS,
      expectUnchanged: expectNoCreatedOrUpdatedPlace,
    });
    describeAccess('updatePlace', () => helper, {
      query: UPDATE,
      variables: async (context) => ({ id: await genGroupPlace(context), input: INPUT }),
      allowed: ADMINISTRATORS,
      expectUnchanged: expectNoCreatedOrUpdatedPlace,
    });
    describeAccess('deletePlace', () => helper, {
      query: DELETE,
      variables: async (context) => ({ id: await genGroupPlace(context) }),
      allowed: ADMINISTRATORS,
      // the main place and the other one
      expectUnchanged: async (context) => expect(await getPlaces(context)).toHaveLength(2),
    });

    describe('with a move', () => {
      describeAccess('deletePlace', () => helper, {
        query: MOVE_AND_DELETE,
        variables: async (context) => {
          const id = await genGroupPlace(context);
          await context.generators.genMultiDistrib({ groupIdOrEntity: context.group, placeIdOrEntity: id });
          const [main] = await getPlaces(context);
          return { id, to: main.id };
        },
        allowed: ADMINISTRATORS,
        expectUnchanged: async (context) => {
          const [, place] = await getPlaces(context);
          expect(await repository(MultiDistribEntity).count({ placeId: place.id })).toBe(1);
        },
      });
    });

    it.each(['Membership', 'ContractAdmin', 'Messages'])(
      'denies a manager with the %s right only',
      async (right) => {
        const manager = await generators.genUser({ rights: [] });
        await generators.genUserGroup({
          userIdOrEntity: manager,
          groupIdOrEntity: group,
          rights: [{ right }],
        });
        const { errors } = await helper
          .createApolloClient(manager)
          .query({ query: CREATE, variables: { groupId: group.id, input: INPUT } });
        expect(errors).toHaveLength(1);
        expect(await countPlaces()).toBe(0);
      },
    );
  });

  /**
   * Results of camap-hx for the same inputs, while its geocoding was out of order.
   * Differences wanted in the new version, by name of case:
   */
  describe('same results as camap-hx', () => {
    const REFUSED_INSTEAD_OF_CHANGED = [
      'coordonnées hors limites', // set to 90, -180
      'nom de 65 caractères', // cut
    ];
    const ACCEPTED_INSTEAD_OF_REFUSED = ['Espagne', 'autre pays']; // France and Belgium only

    const toInput = ({ lat, lng, ...input }: HxInput) => ({
      ...input,
      lat: lat === '' ? null : Number(lat),
      lng: lng === '' ? null : Number(lng),
    });
    const getSaved = async () => {
      const place = await placesRepo.findOne({ where: { groupId: group.id } });
      if (!place) return null;
      const { name, address1, address2, zipCode, city, country, lat, lng } = place;
      return { name, address1, address2, zipCode, city, country, lat, lng };
    };

    it.each(reference.create.map((test) => [test.name, test] as const))(
      'creation: %s',
      async (name, { input, saved }) => {
        await send(CREATE, { groupId: group.id, input: toInput(input) });
        const expected = ACCEPTED_INSTEAD_OF_REFUSED.includes(name)
          ? { ...toInput(input), address2: null }
          : saved;
        expect(await getSaved()).toEqual(
          REFUSED_INSTEAD_OF_CHANGED.includes(name) ? null : expected,
        );
      },
    );

    it.each(reference.update.map((test) => [test.name, test] as const))(
      'update: %s',
      async (_, { before, input, saved }) => {
        const { id } = await genPlace(before);
        await send(UPDATE, { id, input: toInput(input) });
        expect(await getSaved()).toEqual(saved);
      },
    );

    const LINKS: Record<string, (placeId: number) => Promise<unknown>> = {
      aucun: async () => undefined,
      'distribution générale': (placeId) =>
        generators.genMultiDistrib({ groupIdOrEntity: group, placeIdOrEntity: placeId }),
      cycle: (placeId) =>
        repository(DistributionCycleEntity).insert({
          cycleType: DistributionCycleType.Weekly,
          groupId: group.id,
          placeId,
          raw_startDate: new Date(),
          raw_endDate: new Date(),
          raw_startHour: new Date(),
          raw_endHour: new Date(),
          raw_openingHour: new Date(),
          raw_closingHour: new Date(),
        }),
      'lieu principal du groupe': (placeId) =>
        repository(GroupEntity).update(group.id, { placeId }),
    };

    it.each(reference.delete.map((test) => [test.name, test] as const))(
      'deletion, link: %s',
      async (name, { deleted }) => {
        const { id } = await genPlace();
        await LINKS[name](id);

        const { data } = await send(GROUP_PLACES, { groupId: group.id });
        expect(data.groupPlaces).toEqual([expect.objectContaining({ id, isDeletable: deleted })]);

        const { errors } = await send(DELETE, { id });
        expect(errors?.[0]?.message).toBe(deleted ? undefined : 'placeUsedByDistributions');
        expect(await countPlaces()).toBe(deleted ? 0 : 1);
        expect((await repository(GroupEntity).findOne(group.id)).placeId).toBeNull();
      },
    );
  });

  it('refuses to delete a place with the distribution of a vendor only', async () => {
    const { id } = await genPlace();
    const multiDistrib = await generators.genMultiDistrib({ groupIdOrEntity: group });
    await generators.genDistribution({ multiDistribIdOrEntity: multiDistrib, placeIdOrEntity: id });
    expect(await repository(MultiDistribEntity).count({ placeId: id })).toBe(0);

    const { errors } = await send(DELETE, { id });
    expect(errors?.[0]?.message).toBe('placeUsedByDistributions');
  });

  describe('deletion with a move to another place', () => {
    const PAST = new Date(2020, 0, 8, 18);
    const FUTURE = new Date(2090, 0, 8, 18);
    const move = (id: number, to: number) => send(MOVE_AND_DELETE, { id, to });
    const genGeneral = (placeId: number, distribStartDate: Date) =>
      generators.genMultiDistrib({ groupIdOrEntity: group, placeIdOrEntity: placeId, distribStartDate });

    it('moves the past and coming distributions, the cycles and the main place', async () => {
      const [old, target] = [await genPlace(), await genPlace({ name: 'Halle' })];
      const past = await genGeneral(old.id, PAST);
      const coming = await genGeneral(old.id, FUTURE);
      const distribution = await generators.genDistribution({ multiDistribIdOrEntity: coming, placeIdOrEntity: old.id });
      const { id: cycleId } = await repository(DistributionCycleEntity).save({
        cycleType: DistributionCycleType.Weekly,
        groupId: group.id,
        placeId: old.id,
        raw_startDate: PAST,
        raw_endDate: PAST,
        raw_startHour: PAST,
        raw_endHour: PAST,
        raw_openingHour: PAST,
        raw_closingHour: PAST,
      });
      await repository(GroupEntity).update(group.id, { placeId: old.id });

      const before = await send(GROUP_PLACES, { groupId: group.id });
      expect(before.data.groupPlaces).toEqual([
        expect.objectContaining({ id: target.id, distributionsCount: 0, upcomingDistributionsCount: 0 }),
        expect.objectContaining({ id: old.id, distributionsCount: 2, upcomingDistributionsCount: 1 }),
      ]);

      const { errors } = await move(old.id, target.id);
      expect(errors).toBeUndefined();
      expect(await placesRepo.findOne(old.id)).toBeUndefined();
      const moved = [
        await repository(MultiDistribEntity).findOne(past.id),
        await repository(MultiDistribEntity).findOne(coming.id),
        await repository(DistributionEntity).findOne(distribution.id),
        await repository(DistributionCycleEntity).findOne(cycleId),
        await repository(GroupEntity).findOne(group.id),
      ];
      expect(moved.map((entity) => entity?.placeId)).toEqual(Array(5).fill(target.id));
      expect((await repository(MultiDistribEntity).findOne(past.id)).raw_distribStartDate).toEqual(PAST);
    });

    it('changes nothing when both places have a distribution at the same time', async () => {
      const [old, target] = [await genPlace(), await genPlace()];
      const [same, other] = [await genGeneral(old.id, FUTURE), await genGeneral(old.id, PAST)];
      await genGeneral(target.id, FUTURE);

      const { errors } = await move(old.id, target.id);
      expect(errors?.[0]?.message).toBe('placeMoveSameDate');
      expect(errors?.[0]?.extensions?.originalError).toMatchObject({ options: { dates: '08/01/2090 18:00' } });
      expect(await countPlaces()).toBe(2);
      for (const { id } of [same, other]) {
        expect((await repository(MultiDistribEntity).findOne(id)).placeId).toBe(old.id);
      }
    });

    it.each(['another group', 'the same place', 'an unknown place'])('refuses %s', async (name) => {
      const old = await genPlace();
      const { id } = await genGeneral(old.id, FUTURE);
      const otherPlace = await generators.genPlace({});
      const targets: Record<string, number> = {
        'another group': otherPlace.id,
        'the same place': old.id,
        'an unknown place': 999999,
      };
      const { errors } = await move(old.id, targets[name]);
      expect(errors?.[0]?.message).toBe('placeMoveInvalid');
      expect((await repository(MultiDistribEntity).findOne(id)).placeId).toBe(old.id);
    });
  });

  it('lists the places of the group only', async () => {
    const [b, a] = [await genPlace({ name: 'B' }), await genPlace({ name: 'A' })];
    await generators.genGroup({});
    const { data } = await send(GROUP_PLACES, { groupId: group.id });
    expect(data.groupPlaces.map(({ id }: { id: number }) => id)).toEqual([a.id, b.id]);
  });

  describe('position', () => {
    it('locates the address of a new place', async () => {
      geocode.mockResolvedValue({ status: 'found', ...CAYENNE });
      const { location, place } = await expectSaved(CREATE, { groupId: group.id, input: INPUT });
      expect({ location, place }).toMatchObject({ location: 'FOUND', place: CAYENNE });
      expect(geocode).toHaveBeenCalledWith(ADDRESS);
    });

    it('locates the new address of a place', async () => {
      const { id } = await genPlace();
      geocode.mockResolvedValue({ status: 'approximate', ...CAYENNE });
      const { location, place } = await expectSaved(UPDATE, {
        id,
        input: { ...INPUT, ...NANTES, city: 'Cayenne', zipCode: '97300' },
      });
      expect({ location, place }).toMatchObject({ location: 'APPROXIMATE', place: CAYENNE });
    });

    it('locates again a place without coordinates', async () => {
      const { id } = await genPlace({ lat: null, lng: null });
      geocode.mockResolvedValue({ status: 'found', ...NANTES });
      expect((await expectSaved(UPDATE, { id, input: INPUT })).place).toMatchObject(NANTES);
    });

    it('never overwrites a position chosen by hand', async () => {
      geocode.mockResolvedValue({ status: 'found', ...NANTES });
      const created = await expectSaved(CREATE, {
        groupId: group.id,
        input: { ...INPUT, ...CAYENNE },
      });
      expect(created).toMatchObject({ location: 'KEPT', place: CAYENNE });

      const { id } = await genPlace();
      const updated = await expectSaved(UPDATE, {
        id,
        input: { ...INPUT, ...CAYENNE, address1: '2 rue de la Paix' },
      });
      expect(updated).toMatchObject({ location: 'KEPT', place: CAYENNE });
      expect(geocode).not.toHaveBeenCalled();
    });

    it('does not locate the same address again', async () => {
      const { id } = await genPlace();
      await expectSaved(UPDATE, { id, input: { ...INPUT, ...NANTES, name: 'Halle' } });
      expect(geocode).not.toHaveBeenCalled();
    });

    it('returns the position of an address', async () => {
      geocode.mockResolvedValue({ status: 'found', ...NANTES });
      const found = await send(LOCATE, { address: ADDRESS });
      expect(found.data.locateAddress).toEqual({ location: 'FOUND', ...NANTES });

      // the street, then the town
      geocode.mockResolvedValueOnce({ status: 'notFound' });
      geocode.mockResolvedValueOnce({ status: 'approximate', ...NANTES });
      const town = await send(LOCATE, { address: ADDRESS });
      expect(town.data.locateAddress).toEqual({ location: 'APPROXIMATE', ...NANTES });

      geocode.mockResolvedValue({ status: 'notFound' });
      const notFound = await send(LOCATE, { address: ADDRESS });
      expect(notFound.data.locateAddress).toEqual({ location: 'NOT_FOUND', lat: null, lng: null });
    });
  });

  it.each(['FR', 'GF', 'RE', 'BE', 'CH', 'LU', 'MC', 'AD', '-'])(
    'accepts a place in the country %s',
    async (country) => {
      const { place } = await expectSaved(CREATE, { groupId: group.id, input: { ...INPUT, country } });
      expect(place.country).toBe(country);
    },
  );

  it('refuses a country that is not a code, except the one of an older place', async () => {
    const country = 'Belgique';
    const { errors } = await send(CREATE, { groupId: group.id, input: { ...INPUT, country } });
    expect(errors?.[0]?.message).toBe('placeCountryInvalid');

    const { id } = await genPlace({ country });
    const input = { ...INPUT, ...NANTES, name: 'Halle', country };
    expect((await expectSaved(UPDATE, { id, input })).place).toMatchObject({ name: 'Halle', country });
  });

  it.each([
    [UPDATE, { id: 999999, input: INPUT }],
    [DELETE, { id: 999999 }],
  ])('fails for an unknown place: %s', async (query, variables) => {
    const { errors } = await send(query, variables);
    expect(errors?.[0]?.message).toBe('Place not found');
  });
});
