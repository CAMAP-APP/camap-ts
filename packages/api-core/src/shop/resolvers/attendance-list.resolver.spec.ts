import { UnauthorizedException } from '@nestjs/common';
import { AttendanceListResolver } from './attendance-list.resolver';

const CATALOG_ID = 10;
const DISTRIBUTION_ID = 20;
const MULTI_DISTRIB_ID = 30;
const USER = { id: 1 };

describe('AttendanceListResolver.attendanceVariableContract', () => {
  const readOrders = jest.fn();
  const canManageCatalog = jest.fn();
  const userIsVolunteerOfMultiDistribs = jest.fn();

  const catalog = { id: CATALOG_ID, type: 1, groupId: 5 };
  const subscription = { id: 40 };
  const distribution = {
    id: DISTRIBUTION_ID,
    catalogId: CATALOG_ID,
    multiDistribId: MULTI_DISTRIB_ID,
    get userOrders() {
      return readOrders();
    },
  };

  const callQuery = () => {
    const resolver = new AttendanceListResolver(
      { findOneById: jest.fn().mockResolvedValue(catalog) } as never,
      {} as never,
      { findOneDistribution: jest.fn().mockResolvedValue(distribution) } as never,
      { canManageCatalog } as never,
      { userIsVolunteerOfMultiDistribs } as never,
    );
    return resolver.attendanceVariableContract(USER, CATALOG_ID, DISTRIBUTION_ID);
  };

  beforeEach(() => {
    jest.resetAllMocks();
    canManageCatalog.mockResolvedValue(false);
    userIsVolunteerOfMultiDistribs.mockResolvedValue(false);
    readOrders.mockResolvedValue([
      { subscriptionId: 40, subscription: Promise.resolve(subscription) },
    ]);
  });

  it('refuse un utilisateur connecté sans droit, sans lire les commandes', async () => {
    await expect(callQuery()).rejects.toThrow(UnauthorizedException);
    expect(readOrders).not.toHaveBeenCalled();
  });

  it('autorise un gestionnaire du catalogue', async () => {
    canManageCatalog.mockResolvedValue(true);

    await expect(callQuery()).resolves.toEqual({
      catalog,
      distribution,
      subscriptions: [subscription],
    });
    expect(canManageCatalog).toHaveBeenCalledWith(USER, catalog);
  });

  it('autorise un bénévole de cette distribution', async () => {
    userIsVolunteerOfMultiDistribs.mockResolvedValue(true);

    const { subscriptions } = await callQuery();

    expect(subscriptions).toEqual([subscription]);
    expect(userIsVolunteerOfMultiDistribs).toHaveBeenCalledWith([MULTI_DISTRIB_ID], USER.id);
  });
});

describe('AttendanceListResolver.attendanceClassicContract', () => {
  const findByCatalogIdInRange = jest.fn();
  const searchDistribs = jest.fn();
  const canManageAllCatalogs = jest.fn();
  const canManageCatalog = jest.fn();
  const userIsVolunteerOfMultiDistribs = jest.fn();

  const subscription = { id: 40 };
  const distribution = { id: DISTRIBUTION_ID, multiDistribId: MULTI_DISTRIB_ID };
  const catalog = {
    id: CATALOG_ID,
    type: 0,
    groupId: 5,
    startDate: new Date('2026-01-01T00:00:00Z'),
    endDate: new Date('2026-12-31T00:00:00Z'),
    distributions: Promise.resolve([distribution, distribution]),
  };

  const callQuery = () => {
    const resolver = new AttendanceListResolver(
      { findOneById: jest.fn().mockResolvedValue(catalog) } as never,
      { findByCatalogIdInRange } as never,
      { searchDistribs } as never,
      { canManageAllCatalogs, canManageCatalog } as never,
      { userIsVolunteerOfMultiDistribs } as never,
    );
    return resolver.attendanceClassicContract(USER, CATALOG_ID);
  };

  beforeEach(() => {
    jest.resetAllMocks();
    canManageAllCatalogs.mockResolvedValue(false);
    canManageCatalog.mockResolvedValue(false);
    userIsVolunteerOfMultiDistribs.mockResolvedValue(false);
    findByCatalogIdInRange.mockResolvedValue([subscription]);
    searchDistribs.mockResolvedValue([distribution]);
  });

  it('refuse un coordinateur dont le droit porte sur un autre catalogue', async () => {
    // canManageAllCatalogs() répond vrai dès qu'un droit existe sur un catalogue du groupe
    canManageAllCatalogs.mockResolvedValue(true);

    await expect(callQuery()).rejects.toThrow(UnauthorizedException);
    expect(findByCatalogIdInRange).not.toHaveBeenCalled();
    expect(searchDistribs).not.toHaveBeenCalled();
  });

  it('autorise un gestionnaire du catalogue', async () => {
    canManageCatalog.mockResolvedValue(true);

    await expect(callQuery()).resolves.toEqual({
      catalog,
      subscriptions: [subscription],
      distributions: [distribution],
    });
    expect(canManageCatalog).toHaveBeenCalledWith(USER, catalog);
  });

  it("autorise un bénévole d'une distribution du catalogue", async () => {
    userIsVolunteerOfMultiDistribs.mockResolvedValue(true);

    const { subscriptions } = await callQuery();

    expect(subscriptions).toEqual([subscription]);
    expect(userIsVolunteerOfMultiDistribs).toHaveBeenCalledWith([MULTI_DISTRIB_ID], USER.id);
  });
});
