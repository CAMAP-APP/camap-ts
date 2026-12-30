import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { GeocodingResult } from '../src/geocoding/geocoding.interfaces';
import { GeocodingService } from '../src/geocoding/geocoding.service';
import { GroupEntity } from '../src/groups/entities/group.entity';
import { UserGroupEntity } from '../src/groups/entities/user-group.entity';
import { PlaceEntity } from '../src/places/models/place.entity';
import { UserEntity } from '../src/users/models/user.entity';
import { describeAccess } from './access';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

const CREATE = `mutation($input: CreateGroupInput!) {
  createGroup(input: $input) { groupId location }
}`;

const PLACE = {
  name: 'Salle',
  address1: '1 rue de la Paix',
  address2: null,
  zipCode: '44000',
  city: 'Nantes',
  country: 'FR',
};
const NANTES = { lat: 47.2184, lng: -1.5536 };
const SAINT_DENIS = { lat: -20.8789, lng: 55.4481 };
const CAYENNE = { lat: 4.9224, lng: -52.3135 };

const collapseSpaces = (text: string): string => text.replace(/\s+/g, ' ');

describe('Creation of a group (e2e)', () => {
  let helper: TestContextHelper;
  let generators: DatasetGenerators;
  let groupsRepo: Repository<GroupEntity>;
  let userGroupsRepo: Repository<UserGroupEntity>;
  let placesRepo: Repository<PlaceEntity>;
  let superAdmin: UserEntity;
  let geocode: jest.SpyInstance<Promise<GeocodingResult>>;
  let groupName: string;
  let nameCount = 0;

  const repository = <T>(entity: new () => T) =>
    helper.app.get<Repository<T>>(getRepositoryToken(entity));

  const send = (input: Record<string, unknown>) =>
    helper.createApolloClient(superAdmin).query({ query: CREATE, variables: { input } });

  const expectCreated = async (input: Record<string, unknown>) => {
    const { data, errors } = await send(input);
    expect(errors).toBeUndefined();
    const { groupId, location } = data.createGroup as { groupId: number; location: string };
    return {
      location,
      group: await groupsRepo.findOne(groupId),
      userGroups: await userGroupsRepo.find({ groupId }),
      places: await placesRepo.find({ groupId }),
    };
  };

  const expectNoGroup = async () => expect(await groupsRepo.count({ name: groupName })).toBe(0);

  beforeAll(async () => {
    helper = await initTestApp();
    generators = await helper.getGenerators();
    groupsRepo = repository(GroupEntity);
    userGroupsRepo = repository(UserGroupEntity);
    placesRepo = repository(PlaceEntity);
    superAdmin = await generators.genUser({ rights: [0] });
    // never calls the real providers
    geocode = jest.spyOn(helper.app.get(GeocodingService), 'geocode');
  });

  beforeEach(() => {
    nameCount += 1;
    groupName = `AMAP e2e ${Date.now()}-${nameCount}`;
    geocode.mockReset();
    geocode.mockResolvedValue({ status: 'found', ...NANTES });
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  describeAccess('createGroup', () => helper, {
    query: CREATE,
    variables: () => ({ input: { name: groupName, place: PLACE } }),
    allowed: ['superAdmin'],
    expectUnchanged: async () => {
      await expectNoGroup();
      expect(geocode).not.toHaveBeenCalled();
    },
  });

  /** Values of the constructor of `db.Group`, and of `Group.doCreate()`, in camap-hx */
  it('creates the same group as camap-hx', async () => {
    const { group } = await expectCreated({ name: groupName, place: PLACE });

    expect(group).toMatchObject({
      name: groupName,
      userId: superAdmin.id,
      flags: 0,
      regOption: 1,
      allowedPaymentsType: ['cash', 'check'],
      checkOrder: '',
      currency: '€',
      currencyCode: 'EUR',
      vatRates: [
        { label: 'TVA alimentaire', value: 5.5 },
        { label: 'TVA standard', value: 20 },
      ],
      daysBeforeDutyPeriodsOpen: 60,
      daysAfterClosingBeforeHidingDutyPeriods: 30,
      volunteersMailDaysBeforeDutyPeriod: 4,
      vacantVolunteerRolesMailDaysBeforeDutyPeriod: 7,
      membershipRenewalDate: null,
      membershipFee: null,
      txtHome: null,
      txtIntro: null,
      txtDistrib: null,
      extUrl: null,
      iban: null,
      allowMoneyPotWithNegativeBalance: null,
      legalReprId: null,
      imageId: null,
      disabled: null,
    });
    expect(!!group.hasMembership).toBe(true);
    expect(Math.abs(Date.now() - group.cdate.getTime())).toBeLessThan(60 * 1000);
    expect(collapseSpaces(group.volunteersMailContent)).toBe(
      '<b>Rappel : Vous êtes inscrit·e à la permanence du [DATE_DISTRIBUTION],</b><br/> ' +
        'Lieu de distribution : [LIEU_DISTRIBUTION]<br/> <br/> ' +
        'Voici la liste des bénévoles inscrits :<br/> [LISTE_BENEVOLES]<br/>',
    );
    expect(collapseSpaces(group.alertMailContent)).toBe(
      'Nous avons besoin de <b>bénévoles pour la permanence du [DATE_DISTRIBUTION]</b><br/> ' +
        'Lieu de distribution : [LIEU_DISTRIBUTION]<br/> Les roles suivants sont à pourvoir :<br/> ' +
        '[ROLES_MANQUANTS]<br/> Cliquez sur "calendrier des permanences" pour vous inscrire !',
    );
  });

  it('makes the creator the only member, with every right', async () => {
    const { userGroups } = await expectCreated({ name: groupName, place: PLACE });
    expect(userGroups).toHaveLength(1);
    expect(userGroups[0]).toMatchObject({
      userId: superAdmin.id,
      balance: 0,
      rights: ['GroupAdmin', 'Membership', 'Messages', 'ContractAdmin'].map((right) => ({
        right,
        params: null,
      })),
    });
  });

  it.each([
    ['Nantes', '44000', 'FR', NANTES],
    ['Saint-Denis', '97400', 'FR', SAINT_DENIS],
    ['Cayenne', '97300', 'FR', CAYENNE],
    ['Schaerbeek', '1030', 'BE', { lat: 50.8676, lng: 4.3737 }],
  ])('creates the place, located: %s', async (city, zipCode, country, coordinates) => {
    geocode.mockResolvedValue({ status: 'found', ...coordinates });
    const place = { ...PLACE, city, zipCode, country };
    const { location, places } = await expectCreated({ name: groupName, place });
    expect(location).toBe('FOUND');
    expect(places).toEqual([expect.objectContaining({ ...place, ...coordinates })]);
  });

  it('keeps the position chosen on the map', async () => {
    const { location, places } = await expectCreated({
      name: groupName,
      place: { ...PLACE, ...CAYENNE },
    });
    expect(location).toBe('KEPT');
    expect(places[0]).toMatchObject(CAYENNE);
    expect(geocode).not.toHaveBeenCalled();
  });

  it.each([
    ['notFound', 'NOT_FOUND'],
    ['unavailable', 'UNAVAILABLE'],
  ] as const)('creates the group without position when the address is %s', async (status, expected) => {
    geocode.mockResolvedValue({ status });
    const { location, group, places } = await expectCreated({ name: groupName, place: PLACE });
    expect(location).toBe(expected);
    expect(group.name).toBe(groupName);
    expect(places).toEqual([expect.objectContaining({ ...PLACE, lat: null, lng: null })]);
  });

  it('removes the spaces around the names', async () => {
    const { group, places } = await expectCreated({
      name: `  ${groupName}  `,
      place: { ...PLACE, name: ' Salle ' },
    });
    expect(group.name).toBe(groupName);
    expect(places[0].name).toBe('Salle');
  });

  it.each([
    ['empty name', { name: '   ' }],
    ['long name', { name: 'a'.repeat(65) }],
    ['place without name', { place: { ...PLACE, name: ' ' } }],
    ['place without town', { place: { ...PLACE, city: '' } }],
    ['place without zip code', { place: { ...PLACE, zipCode: '' } }],
    ['wrong latitude', { place: { ...PLACE, lat: 91, lng: 0 } }],
  ])('refuses: %s', async (_, changes) => {
    const count = await groupsRepo.count();
    const { errors } = await send({ name: groupName, place: PLACE, ...changes });
    expect(errors).toHaveLength(1);
    expect(await groupsRepo.count()).toBe(count);
  });

  it('creates nothing when the place is refused', async () => {
    const { errors } = await send({ name: groupName, place: { ...PLACE, country: 'Belgique' } });
    expect(errors?.[0]?.message).toBe('placeCountryInvalid');
    await expectNoGroup();
  });
});
