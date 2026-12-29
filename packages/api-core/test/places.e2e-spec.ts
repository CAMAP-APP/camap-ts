import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { GroupEntity } from '../src/groups/entities/group.entity';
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

const MAP_QUERY = `query(
  $lat: Float, $lng: Float, $minLat: Float, $minLng: Float, $maxLat: Float, $maxLng: Float
) {
  getGroupsOnMap(
    lat: $lat, lng: $lng, minLat: $minLat, minLng: $minLng, maxLat: $maxLat, maxLng: $maxLng
  ) { id name image placeId place { id name lat lng } }
}`;

type Coordinates = { lat: number | null; lng: number | null };
type GroupOnMap = { id: number; placeId: number; place: Coordinates & { id: number } };

describe('Places (e2e)', () => {
  let helper: TestContextHelper;
  let generators: DatasetGenerators;
  let placesRepo: Repository<PlaceEntity>;

  const genGroupAt = async ({ lat, lng }: Coordinates): Promise<GroupEntity> => {
    const group = await generators.genGroup({});
    await placesRepo.update(group.placeId, { lat, lng });
    return group;
  };

  /** Box of about 100 km around a point */
  const zoneAround = ({ lat, lng }: { lat: number; lng: number }) => ({
    minLat: lat - 0.5,
    maxLat: lat + 0.5,
    minLng: lng - 0.5,
    maxLng: lng + 0.5,
  });

  beforeAll(async () => {
    helper = await initTestApp();
    generators = await helper.getGenerators();
    placesRepo = helper.app.get<Repository<PlaceEntity>>(getRepositoryToken(PlaceEntity));
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  describeAccess('place', () => helper, {
    query: PLACE_QUERY,
    variables: ({ group }) => ({ id: group.placeId }),
    allowed: EVERYONE,
  });

  describeAccess('getGroupsOnMap', () => helper, {
    query: MAP_QUERY,
    variables: () => PARIS,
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

  describe('getGroupsOnMap', () => {
    const readMap = async (variables: Record<string, number>): Promise<GroupOnMap[]> => {
      const { data, errors } = await helper
        .createApolloClient()
        .query({ query: MAP_QUERY, variables });
      expect(errors).toBeUndefined();
      return data.getGroupsOnMap;
    };
    const readIds = async (variables: Record<string, number>) =>
      (await readMap(variables)).map(({ id }) => id);

    // the generators place each group at random: take the other tests off the map
    beforeEach(async () => {
      await placesRepo
        .createQueryBuilder()
        .update()
        .set({ lat: null, lng: null })
        .execute();
    });

    it.each([
      ['Paris', PARIS],
      ['Nantes', NANTES],
      ['Cayenne', CAYENNE],
      ['La Réunion', LA_REUNION],
    ])('finds the group of %s by zone and by location', async (_, coordinates) => {
      const groups = new Map<Coordinates, GroupEntity>();
      for (const point of [PARIS, NANTES, CAYENNE, LA_REUNION]) {
        groups.set(point, await genGroupAt(point));
      }
      const { id, name, placeId } = groups.get(coordinates);

      const expected = [
        expect.objectContaining({
          id,
          name,
          placeId,
          place: expect.objectContaining({ id: placeId, ...coordinates }),
        }),
      ];
      expect(await readMap(zoneAround(coordinates))).toEqual(expected);
      expect(await readMap(coordinates)).toEqual(expected);
    });

    it('returns one entry per place of a group', async () => {
      const group = await genGroupAt(PARIS);
      const secondPlace = await generators.genPlace({ groupIdOrEntity: group, ...PARIS });
      const entries = await readMap(zoneAround(PARIS));
      expect(entries.map(({ id }) => id)).toEqual([group.id, group.id]);
      expect(entries.map(({ placeId }) => placeId).sort((a, b) => a - b)).toEqual([
        group.placeId,
        secondPlace.id,
      ]);
    });

    it('ignores the places without coordinates', async () => {
      await genGroupAt({ lat: null, lng: null });
      const located = await genGroupAt(PARIS);
      expect(await readIds(PARIS)).toEqual([located.id]);
      expect(await readIds(zoneAround(PARIS))).toEqual([located.id]);
    });

    it('returns the 10 closest groups, the closest first', async () => {
      const ids: number[] = [];
      for (let rank = 0; rank < 12; rank += 1) {
        ids.push((await genGroupAt({ lat: PARIS.lat + rank / 100, lng: PARIS.lng })).id);
      }
      expect(await readIds(PARIS)).toEqual(ids.slice(0, 10));
    });

    it('returns nothing when the zone is too large', async () => {
      await genGroupAt(PARIS);
      const zone = zoneAround(PARIS);
      expect(await readIds({ ...zone, minLat: 30, maxLat: 50.1 })).toEqual([]);
      expect(await readIds({ ...zone, minLng: -20, maxLng: 18.1 })).toEqual([]);
      expect(await readIds({ minLat: 30, maxLat: 50, minLng: -20, maxLng: 18 })).toHaveLength(1);
    });

    it('requires a location or a whole zone', async () => {
      for (const variables of [{}, { lat: 48 }, { minLat: 48, maxLat: 49, minLng: 2 }]) {
        const { data, errors } = await helper
          .createApolloClient()
          .query({ query: MAP_QUERY, variables });
        expect(data).toBeUndefined();
        expect(errors?.[0]?.message).toBe('Please provide parameters');
      }
    });
  });
});
