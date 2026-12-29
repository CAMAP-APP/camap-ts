import { MockedProvider, MockedResponse } from '@apollo/client/testing';
import { GetGroupsOnMapDocument, GetGroupsOnMapQueryVariables } from '@gql';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import React from 'react';
import GroupMap, { GroupMapProps } from './GroupMap.module';

type FetchGroupsInsideBox = (
  minLat: number,
  maxLat: number,
  minLng: number,
  maxLng: number,
) => Promise<void>;

const mockSearchAddress = jest.fn();
let mockFetchGroupsInsideBox: FetchGroupsInsideBox;

jest.mock('react-i18next', () => {
  const t = (key: string) => key;
  return { useTranslation: () => ({ t }) };
});
jest.mock('@utils/mapbox-geocoding', () => ({
  __esModule: true,
  default: () => ({ places: mockSearchAddress }),
}));
// The Leaflet map needs a real layout: only its search by zone is kept
jest.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@components/map/GroupMapRoot', () => ({
  __esModule: true,
  default: (props: { fetchGroupsInsideBox: FetchGroupsInsideBox }) => {
    mockFetchGroupsInsideBox = props.fetchGroupsInsideBox;
    return null;
  },
}));

const CAYENNE = { lat: 4.9224, lng: -52.3135 };

const group = (id: number, name: string, lat: number, lng: number, image: string | null = null) => ({
  __typename: 'GroupPreviewMap',
  id,
  name,
  image,
  placeId: id * 10,
  place: {
    __typename: 'Place',
    id: id * 10,
    name: 'Halle',
    lat,
    lng,
    address1: `${id} rue du Marché`,
    address2: null,
    zipCode: '97300',
    city: 'Cayenne',
  },
});

const groupsMock = (
  variables: GetGroupsOnMapQueryVariables,
  getGroupsOnMap: ReturnType<typeof group>[],
): MockedResponse => ({
  request: { query: GetGroupsOnMapDocument, variables },
  result: { data: { getGroupsOnMap } },
});

describe('GroupMap', () => {
  beforeAll(() => {
    window._Camap = { theme: { id: 'default' } } as typeof window._Camap;
  });

  beforeEach(() => {
    mockSearchAddress.mockReset();
    mockSearchAddress.mockResolvedValue({
      // GeoJSON order: longitude first
      features: [
        {
          id: 'cayenne',
          place_name: 'Cayenne, Guyane française',
          geometry: { coordinates: [CAYENNE.lng, CAYENNE.lat] },
        },
      ],
    });
  });

  afterEach(cleanup);

  const renderMap = (mocks: MockedResponse[], props: GroupMapProps = {}) =>
    render(
      <MockedProvider mocks={mocks}>
        <GroupMap {...props} />
      </MockedProvider>,
    );

  it('lists the groups around the initial position, with their address and page', async () => {
    const view = renderMap(
      [groupsMock(CAYENNE, [group(1, 'AMAP du Marché', 4.93, -52.32)])],
      { initLat: CAYENNE.lat, initLng: CAYENNE.lng },
    );

    const link = (await view.findByText('AMAP du Marché')).closest('a');
    expect(link?.getAttribute('href')).toBe('/group/1');
    expect(link?.textContent).toContain('1 rue du Marché');
    expect(link?.textContent).toContain('97300 Cayenne');
    // about 1.1 km from the position
    expect(link?.textContent).toMatch(/1\.1 km$/);
  });

  it('requests the logo of a group only when it is visible in the list', async () => {
    const view = renderMap(
      [groupsMock(CAYENNE, [group(1, 'AMAP du Marché', 4.93, -52.32, '/file/1_logo')])],
      { initLat: CAYENNE.lat, initLng: CAYENNE.lng },
    );

    const logo = await view.findByRole('img', { name: 'AMAP du Marché' });
    expect(logo.getAttribute('src')).toBe('/file/1_logo');
    // `loading` has no effect in some browsers when it is set after `src`
    const attributes = logo.getAttributeNames();
    expect(logo.getAttribute('loading')).toBe('lazy');
    expect(attributes.indexOf('loading')).toBeLessThan(attributes.indexOf('src'));
  });

  it('searches the groups around the chosen address', async () => {
    const view = renderMap([groupsMock(CAYENNE, [group(1, 'AMAP du Marché', 4.93, -52.32)])]);
    const input = view.getByRole('combobox');

    act(() => input.focus());
    fireEvent.change(input, { target: { value: 'cayenne' } });
    fireEvent.click(await view.findByRole('option'));

    await view.findByText('AMAP du Marché');
    expect(mockSearchAddress).toHaveBeenCalledWith('cayenne');
  });

  it('takes the first result of the initial address', async () => {
    const view = renderMap([groupsMock(CAYENNE, [group(1, 'AMAP du Marché', 4.93, -52.32)])], {
      initAddress: 'Cayenne',
    });
    await view.findByText('AMAP du Marché');
  });

  it('searches the groups of the displayed zone', async () => {
    const zone = { minLat: 4, maxLat: 5, minLng: -53, maxLng: -52 };
    const view = renderMap([groupsMock(zone, [group(1, 'AMAP du Marché', 4.93, -52.32)])]);

    await act(() => mockFetchGroupsInsideBox(zone.minLat, zone.maxLat, zone.minLng, zone.maxLng));
    await view.findByText('AMAP du Marché');
  });

  it('tells an empty zone from a zone that is too large', async () => {
    const zone = { minLat: 4, maxLat: 5, minLng: -53, maxLng: -52 };
    const largeZone = { ...zone, maxLat: 25 };
    const view = renderMap([groupsMock(zone, []), groupsMock(largeZone, [])]);

    await act(() => mockFetchGroupsInsideBox(zone.minLat, zone.maxLat, zone.minLng, zone.maxLng));
    await view.findByText('noGroupFound');

    await act(() =>
      mockFetchGroupsInsideBox(largeZone.minLat, largeZone.maxLat, largeZone.minLng, largeZone.maxLng),
    );
    await waitFor(() => view.getByText('searchZoneTooLarge'));
  });
});
