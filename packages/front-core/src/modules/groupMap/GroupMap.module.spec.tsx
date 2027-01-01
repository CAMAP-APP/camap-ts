import { MockedProvider, MockedResponse } from '@apollo/client/testing';
import { GroupsOnMapDocument, SearchAddressesDocument } from '@gql';
import { act, cleanup, fireEvent, render, RenderResult, waitFor } from '@testing-library/react';
import { GraphQLError } from 'graphql';
import { LatLng, LatLngBounds, latLngBounds } from 'leaflet';
import React from 'react';
import GroupMap, { GroupMapProps } from './GroupMap.module';

let mockRootProps: {
  address?: LatLng;
  highlightedGroup?: { id: number };
  onBoundsChange: (bounds: LatLngBounds) => void;
};

jest.mock('react-i18next', () => {
  const t = (key: string, options?: { count: number }) =>
    options ? `${key} ${options.count}` : key;
  return { useTranslation: () => ({ t }) };
});
// The Leaflet map needs a real layout
jest.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@components/map/GroupMapRoot', () => ({
  __esModule: true,
  default: (props: typeof mockRootProps) => {
    mockRootProps = props;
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

const MARCHE = group(1, 'AMAP du Marché', 4.93, -52.32, '/file/1_logo');
const PLAGE = group(2, 'AMAP de la Plage', 4.95, -52.33);
const NANTES_GROUP = group(3, 'AMAP de Nantes', 47.2184, -1.5536);

const groupsMock: MockedResponse = {
  request: { query: GroupsOnMapDocument },
  result: { data: { groupsOnMap: [PLAGE, MARCHE, NANTES_GROUP] } },
};

const addressesMock = (search: string, label = 'Cayenne (97300)'): MockedResponse => ({
  request: { query: SearchAddressesDocument, variables: { search } },
  result: {
    data: { searchAddresses: [{ __typename: 'AddressSuggestion', label, ...CAYENNE }] },
  },
});

describe('GroupMap', () => {
  beforeAll(() => {
    window._Camap = { theme: { id: 'default' } } as typeof window._Camap;
  });

  afterEach(cleanup);

  const renderMap = (mocks: MockedResponse[] = [], props: GroupMapProps = {}) =>
    render(
      <MockedProvider mocks={[groupsMock, ...mocks]}>
        <GroupMap {...props} />
      </MockedProvider>,
    );
  const showGuyane = () =>
    act(() => mockRootProps.onBoundsChange(latLngBounds([4, -53], [6, -51])));
  const readNames = (view: RenderResult) =>
    view
      .getAllByRole('link')
      .slice(1) // logo of the site
      .map((link) => link.textContent?.match(/^AMAP (du Marché|de la Plage|de Nantes)/)?.[0]);

  it('lists the groups of the displayed area only, by name', async () => {
    const view = renderMap();
    await view.findByText('AMAP de Nantes');
    expect(readNames(view)).toEqual(['AMAP de Nantes']);
    showGuyane();
    expect(readNames(view)).toEqual(['AMAP de la Plage', 'AMAP du Marché']);
    view.getByText('visibleGroups 2');
  });

  it('gives the address, the page and the distance, the closest first', async () => {
    const view = renderMap([], { initLat: CAYENNE.lat, initLng: CAYENNE.lng });
    await view.findByText('AMAP de Nantes');
    showGuyane();
    expect(readNames(view)).toEqual(['AMAP du Marché', 'AMAP de la Plage']);

    const link = view.getByText('AMAP du Marché').closest('a');
    expect(link?.getAttribute('href')).toBe('/group/1');
    expect(link?.textContent).toContain('1 rue du Marché');
    expect(link?.textContent).toContain('97300 Cayenne');
    expect(link?.textContent).toMatch(/1,1 km$/);
  });

  it('requests the logo of a group only when it is visible in the list', async () => {
    const view = renderMap();
    await view.findByText('AMAP de Nantes');
    showGuyane();
    const logo = view.getByText('AMAP du Marché').closest('a')?.querySelector('img');
    expect(logo?.getAttribute('src')).toBe('/file/1_logo');
    // `loading` has no effect in some browsers when it is set after `src`
    const attributes = logo?.getAttributeNames() ?? [];
    expect(logo?.getAttribute('loading')).toBe('lazy');
    expect(attributes.indexOf('loading')).toBeLessThan(attributes.indexOf('src'));
  });

  it('highlights on the map the group under the mouse', async () => {
    const view = renderMap();
    const name = await view.findByText('AMAP de Nantes');
    fireEvent.mouseOver(name);
    expect(mockRootProps.highlightedGroup?.id).toBe(3);
    fireEvent.mouseOut(name);
    expect(mockRootProps.highlightedGroup).toBeUndefined();
  });

  it('tells that no group is in the displayed area', async () => {
    const view = renderMap();
    await view.findByText('AMAP de Nantes');
    act(() => mockRootProps.onBoundsChange(latLngBounds([0, 0], [1, 1])));
    view.getByText('noGroupHere');
  });

  const type = (view: RenderResult, value: string) => {
    const input = view.getByRole<HTMLInputElement>('combobox');
    act(() => input.focus());
    fireEvent.change(input, { target: { value } });
    return input;
  };

  it('moves the map to the chosen address', async () => {
    const view = renderMap([addressesMock('cayenne')]);
    const input = type(view, 'cayenne');
    fireEvent.click(await view.findByRole('option'));
    expect(mockRootProps.address).toMatchObject(CAYENNE);
    expect(input.value).toBe('Cayenne (97300)');
  });

  it('searches once the typing pauses, and shows a label unlike the text', async () => {
    // « cay » has no answer: it would show an error
    const view = renderMap([addressesMock('st denis', 'Saint-Denis (97400)')]);
    type(view, 'cay');
    type(view, 'st denis');
    expect((await view.findByRole('option')).textContent).toBe('Saint-Denis (97400)');
  });

  it('asks for more letters, and keeps the text when the field loses the focus', async () => {
    const view = renderMap([]);
    const input = type(view, 'ca');
    await view.findByText('enterAddress');
    act(() => input.blur());
    expect(input.value).toBe('ca');
  });

  it('tells an unknown address from a search that does not answer', async () => {
    const empty: MockedResponse = {
      ...addressesMock('xxxx'),
      result: { data: { searchAddresses: [] } },
    };
    const failure: MockedResponse = {
      request: addressesMock('nantes').request,
      result: { errors: [new GraphQLError('addressSearchUnavailable')] },
    };
    const view = renderMap([empty, failure]);
    type(view, 'xxxx');
    await view.findByText('noAddressFound');
    type(view, 'nantes');
    await view.findByText('addressSearchUnavailable');
  });

  it('takes the first result of the initial address', async () => {
    const view = renderMap([addressesMock('Cayenne')], { initAddress: 'Cayenne' });
    await waitFor(() => expect(mockRootProps.address).toMatchObject(CAYENNE));
    expect(view.getByRole<HTMLInputElement>('combobox').value).toBe('Cayenne');
  });
});
