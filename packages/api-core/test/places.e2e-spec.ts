import { getRepositoryToken } from '@nestjs/typeorm';
import { addDays, subDays, subMonths } from 'date-fns';
import { Repository } from 'typeorm';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { GroupDisabledReason, GroupEntity } from '../src/groups/entities/group.entity';
import { PlaceEntity } from '../src/places/models/place.entity';
import { PlacesService } from '../src/places/services/places.service';
import { describeAccess, EVERYONE } from './access';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

const PARIS = { lat: 48.8566, lng: 2.3522 };
const NANTES = { lat: 47.2184, lng: -1.5536 };
const CAYENNE = { lat: 4.9224, lng: -52.3135 };
const LA_REUNION = { lat: -20.8789, lng: 55.4481 };

const PLACE_QUERY = `query($id: Int!) {
  place(id: $id) { id name address1 address2 city zipCode country lat lng }
}`;

const MAP_QUERY = `{ groupsOnMap { id name image placeId place { id name lat lng } } }`;

type Coordinates = { lat: number | null; lng: number | null };
type GroupOnMap = { id: number; name: string; placeId: number; place: Coordinates & { id: number } };

describe('Places (e2e)', () => {
  let helper: TestContextHelper;
  let generators: DatasetGenerators;
  let placesRepo: Repository<PlaceEntity>;
  let groupsRepo: Repository<GroupEntity>;

  const genGroupAt = async ({ lat, lng }: Coordinates): Promise<GroupEntity> => {
    const group = await generators.genGroup({});
    await placesRepo.update(group.placeId, { lat, lng });
    return group;
  };

  /** One distribution per date */
  const distribute = async (group: GroupEntity, placeId: number, ...dates: Date[]) => {
    for (const distribStartDate of dates) {
      await generators.genMultiDistrib({
        groupIdOrEntity: group,
        placeIdOrEntity: placeId,
        distribStartDate,
      });
    }
  };

  beforeAll(async () => {
    helper = await initTestApp();
    generators = await helper.getGenerators();
    placesRepo = helper.app.get<Repository<PlaceEntity>>(getRepositoryToken(PlaceEntity));
    groupsRepo = helper.app.get<Repository<GroupEntity>>(getRepositoryToken(GroupEntity));
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  describeAccess('place', () => helper, {
    query: PLACE_QUERY,
    variables: ({ group }) => ({ id: group.placeId }),
    allowed: EVERYONE,
  });

  describeAccess('groupsOnMap', () => helper, {
    query: MAP_QUERY,
    variables: () => ({}),
    allowed: EVERYONE,
  });

  describe('place', () => {
    const readPlace = (id: number) =>
      helper.createApolloClient().query({ query: PLACE_QUERY, variables: { id } });

    it('returns the whole address and the coordinates', async () => {
      const group = await generators.genGroup({});
      const address = {
        name: 'Salle des fêtes',
        address1: '1 rue de la Paix',
        address2: 'Bâtiment B',
        city: 'Cayenne',
        zipCode: '97300',
        country: 'GF',
        ...CAYENNE,
      };
      await placesRepo.update(group.placeId, address);

      const { data, errors } = await readPlace(group.placeId);
      expect(errors).toBeUndefined();
      expect(data.place).toEqual({ id: group.placeId, ...address });
    });

    it('returns a place without coordinates', async () => {
      const group = await genGroupAt({ lat: null, lng: null });
      const { data, errors } = await readPlace(group.placeId);
      expect(errors).toBeUndefined();
      expect(data.place).toMatchObject({ lat: null, lng: null });
    });

    it('fails for an unknown place', async () => {
      const { data, errors } = await readPlace(999999);
      expect(data).toBeUndefined();
      expect(errors).toHaveLength(1);
    });
  });

  describe('findFromGroup', () => {
    it('returns the places of the group only', async () => {
      const group = await generators.genGroup({});
      const secondPlace = await generators.genPlace({ groupIdOrEntity: group });
      await generators.genGroup({});

      const places = await helper.app.get(PlacesService).findFromGroup(group.id);
      expect(places.map(({ id }) => id).sort((a, b) => a - b)).toEqual([
        group.placeId,
        secondPlace.id,
      ]);
    });
  });

  describe('groupsOnMap', () => {
    const NEXT_WEEK = addDays(new Date(), 7);

    const readMap = async (): Promise<GroupOnMap[]> => {
      const { data, errors } = await helper.createApolloClient().query({ query: MAP_QUERY });
      expect(errors).toBeUndefined();
      return data.groupsOnMap;
    };
    /** Places shown for a group */
    const readPlaceIds = async (group: GroupEntity) =>
      (await readMap()).filter(({ id }) => id === group.id).map(({ placeId }) => placeId);

    it('returns the groups with their place, overseas included', async () => {
      const expected = [];
      for (const point of [PARIS, NANTES, CAYENNE, LA_REUNION]) {
        const { id, name, placeId } = await genGroupAt(point);
        await distribute({ id } as GroupEntity, placeId, NEXT_WEEK);
        expected.push(
          expect.objectContaining({
            id,
            name,
            placeId,
            place: expect.objectContaining({ id: placeId, ...point }),
          }),
        );
      }
      expect(await readMap()).toEqual(expect.arrayContaining(expected));
    });

    it('shows the place with the most distributions, even if it is not the main one', async () => {
      const group = await genGroupAt(PARIS);
      const usual = await generators.genPlace({ groupIdOrEntity: group, ...NANTES });
      await distribute(group, group.placeId, NEXT_WEEK);
      await distribute(group, usual.id, NEXT_WEEK, addDays(NEXT_WEEK, 7));
      expect(await readPlaceIds(group)).toEqual([usual.id]);
    });

    it('prefers the main place when two places are used as much', async () => {
      const group = await genGroupAt(PARIS);
      const main = await generators.genPlace({ groupIdOrEntity: group, ...NANTES });
      await distribute(group, group.placeId, NEXT_WEEK);
      await distribute(group, main.id, NEXT_WEEK);
      await groupsRepo.update(group.id, { placeId: main.id });
      expect(await readPlaceIds(group)).toEqual([main.id]);
    });

    it('shows another place when the usual one has no coordinates', async () => {
      const group = await genGroupAt({ lat: null, lng: null });
      const located = await generators.genPlace({ groupIdOrEntity: group, ...PARIS });
      await distribute(group, group.placeId, NEXT_WEEK, addDays(NEXT_WEEK, 7));
      await distribute(group, located.id, NEXT_WEEK);
      expect(await readPlaceIds(group)).toEqual([located.id]);
    });

    it('keeps a group whose last distribution is less than 6 months old', async () => {
      const paused = await genGroupAt(PARIS);
      const stopped = await genGroupAt(PARIS);
      const unused = await genGroupAt(PARIS);
      await distribute(paused, paused.placeId, addDays(subMonths(new Date(), 6), 2));
      await distribute(stopped, stopped.placeId, subDays(subMonths(new Date(), 6), 2));
      expect(await readPlaceIds(paused)).toEqual([paused.placeId]);
      expect(await readPlaceIds(stopped)).toEqual([]);
      expect(await readPlaceIds(unused)).toEqual([]);
    });

    it.each(Object.values(GroupDisabledReason))('hides a group disabled as %s', async (disabled) => {
      const group = await genGroupAt(PARIS);
      await distribute(group, group.placeId, NEXT_WEEK);
      await groupsRepo.update(group.id, { disabled });
      expect(await readPlaceIds(group)).toEqual([]);
    });
  });
});
