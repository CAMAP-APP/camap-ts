import { add, sub } from 'date-fns';
import { utcToZonedTime } from 'date-fns-tz';
import { gql } from 'graphql-tag';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { UserRight } from '../src/groups/services/user-groups.service';
import { UserEntity } from '../src/users/models/user.entity';
import { closeTestApp, createApolloClient, initTestApp, TestContextHelper } from './utils';

const CATALOG_HOME_VISIBILITY = gql`
  query catalogHomeVisibility($catalogId: Int!) {
    catalogHomeVisibility(catalogId: $catalogId) {
      visible
      hiddenReasons
      startDate
      nextOrdersOpening
    }
  }
`;

/** Dates are stored in Paris time */
const inDb = (date: Date) => utcToZonedTime(date, 'Europe/Paris');

describe('Catalog home visibility (e2e)', () => {
  let testHelper: TestContextHelper;
  let generators: DatasetGenerators;

  beforeAll(async () => {
    testHelper = await initTestApp();
    generators = await testHelper.getGenerators();
  });

  afterAll(async () => {
    await closeTestApp(testHelper);
  });

  const getVisibility = async (user: UserEntity, catalogId: number) => {
    const { query } = createApolloClient(testHelper, user);
    const { data, errors } = await query({ query: CATALOG_HOME_VISIBILITY, variables: { catalogId } });
    return { visibility: data?.catalogHomeVisibility, errors };
  };

  /** A catalog and a member whose rights are given */
  const genManagedCatalog = async (
    getRights: (catalogId: number) => Array<{ right: string; params?: string[] | null }>,
    dates: { startDate?: Date; orderStartDate?: Date } = {},
  ) => {
    const { genGroup, genUser, genCatalog, genDistribution, genUserGroup } = generators;
    const group = await genGroup({});
    const catalog = await genCatalog({
      groupIdOrdEntity: group,
      startDate: dates.startDate && inDb(dates.startDate),
    });
    await genDistribution({
      catalogIdOrEntity: catalog,
      orderStartDate: dates.orderStartDate && inDb(dates.orderStartDate),
    });
    const user = await genUser({});
    await genUserGroup({ userIdOrEntity: user, groupIdOrEntity: group, rights: getRights(catalog.id) });
    return { catalog, user };
  };

  const allCatalogs = () => [{ right: UserRight.catalogAdmin }];

  it('is visible when orders are open, for the manager of this catalog only', async () => {
    const { catalog, user } = await genManagedCatalog((id) => [
      { right: UserRight.catalogAdmin, params: [id.toString()] },
    ]);
    const { visibility } = await getVisibility(user, catalog.id);
    expect(visibility).toMatchObject({ visible: true, hiddenReasons: [], nextOrdersOpening: null });
  });

  it('reads the dates of the database in Paris time', async () => {
    // a mistake of one hour would change these results
    const justStarted = await genManagedCatalog(allCatalogs, {
      startDate: sub(new Date(), { minutes: 5 }),
      orderStartDate: sub(new Date(), { minutes: 5 }),
    });
    expect((await getVisibility(justStarted.user, justStarted.catalog.id)).visibility.visible).toBe(true);

    const startDate = add(new Date(), { minutes: 5 });
    startDate.setMilliseconds(0);
    const orderStartDate = add(startDate, { minutes: 5 });
    const aboutToStart = await genManagedCatalog(allCatalogs, { startDate, orderStartDate });
    const { visibility } = await getVisibility(aboutToStart.user, aboutToStart.catalog.id);
    expect(visibility.hiddenReasons).toEqual(['NOT_STARTED', 'ORDERS_NOT_OPEN_YET']);
    expect(new Date(visibility.startDate)).toEqual(startDate);
    expect(new Date(visibility.nextOrdersOpening)).toEqual(orderStartDate);
  });

  it('is refused to a member without any right on the catalog', async () => {
    const { catalog, user } = await genManagedCatalog(() => []);
    const { visibility, errors } = await getVisibility(user, catalog.id);
    expect(visibility).toBeFalsy();
    expect(errors).toHaveLength(1);
  });
});
