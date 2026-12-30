import { MockedProvider, MockedResponse } from '@apollo/client/testing';
import {
  CreatePlaceDocument,
  DeletePlaceDocument,
  GroupPlaceFragment,
  GroupPlacesDocument,
  LocateAddressDocument,
  PlaceLocation,
  UpdatePlaceDocument,
} from '@gql';
import { Position } from '@components/map/addressPosition.utils';
import { act, cleanup, fireEvent, render, RenderResult, waitFor } from '@testing-library/react';
import { GraphQLError } from 'graphql';
import React from 'react';
import GroupPlaces from './GroupPlaces.module';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string) => key;
  return { useCamapTranslation: () => ({ t, tPosition: t }) };
});
jest.mock('react-i18next', () => {
  const t = (key: string) => key;
  return { useTranslation: () => ({ t }) };
});
// The Leaflet map needs a real layout
let mockMap: { position: Position | null; onChange: (position: Position) => void };
jest.mock('@components/map/PositionMap', () => ({
  __esModule: true,
  default: (props: typeof mockMap) => {
    mockMap = props;
    return null;
  },
}));

const NANTES = { lat: 47.2184, lng: -1.5536 };
const CAYENNE = { lat: 4.9224, lng: -52.3135 };
const ADDRESS = { address1: '1 rue de la Paix', address2: '', zipCode: '44000', city: 'Nantes', country: 'FR' };

const HALL: GroupPlaceFragment = {
  __typename: 'GroupPlace',
  id: 1,
  name: 'Salle',
  ...ADDRESS,
  address2: null,
  ...NANTES,
  isDeletable: true,
  distributionsCount: 0,
  upcomingDistributionsCount: 0,
};
const MARKET: GroupPlaceFragment = {
  ...HALL,
  id: 2,
  name: 'Halle',
  lat: null,
  lng: null,
  isDeletable: false,
  distributionsCount: 12,
  upcomingDistributionsCount: 3,
};

const listMock = (groupPlaces: GroupPlaceFragment[]): MockedResponse => ({
  request: { query: GroupPlacesDocument, variables: { groupId: 7 } },
  result: { data: { groupPlaces } },
});
const locateMock = (address: typeof ADDRESS, location: PlaceLocation, position?: Position): MockedResponse => ({
  request: { query: LocateAddressDocument, variables: { address } },
  result: {
    data: {
      locateAddress: { __typename: 'LocatedAddress', location, lat: null, lng: null, ...position },
    },
  },
});
const updateMock = (input: Record<string, unknown>, location: PlaceLocation): MockedResponse => ({
  request: { query: UpdatePlaceDocument, variables: { id: 1, input } },
  result: { data: { updatePlace: { __typename: 'SavePlaceResult', location, place: HALL } } },
});

describe('GroupPlaces', () => {
  afterEach(cleanup);

  const renderPlaces = (mocks: MockedResponse[]) =>
    render(
      <MockedProvider mocks={mocks}>
        <GroupPlaces groupId={7} />
      </MockedProvider>,
    );
  const click = (view: RenderResult, name: string) => fireEvent.click(view.getByRole('button', { name }));
  const fill = (view: RenderResult, label: string | RegExp, value: string) =>
    fireEvent.change(view.getByLabelText(label), { target: { value } });

  const openHall = async (mocks: MockedResponse[]) => {
    const view = renderPlaces([listMock([HALL]), ...mocks, listMock([HALL])]);
    fireEvent.click(await view.findByRole('button', { name: 'edit' }));
    return view;
  };

  it('lists the places, and says which ones are off the map or used', async () => {
    const view = renderPlaces([listMock([HALL, MARKET])]);
    const [hall, market] = [await view.findByText('Salle'), view.getByText('Halle')].map((name) => name.closest('tr'));

    expect(hall?.textContent).toContain('1 rue de la Paix, 44000 Nantes');
    expect(hall?.textContent).not.toContain('noPosition');
    expect(hall?.textContent).not.toContain('notDeletable');
    expect(market?.textContent).toContain('noPosition');
    expect(market?.textContent).toContain('notDeletable');
    expect(view.getAllByRole('button', { name: 'delete' })).toHaveLength(2);
  });

  it('says when there is no place', async () => {
    const view = renderPlaces([listMock([])]);
    await view.findByText('noPlace');
  });

  it('creates a place whose address is located by the server', async () => {
    const input = { name: 'Salle', ...ADDRESS, lat: null, lng: null };
    const view = renderPlaces([
      listMock([]),
      {
        request: { query: CreatePlaceDocument, variables: { groupId: 7, input } },
        result: {
          data: {
            createPlace: { __typename: 'SavePlaceResult', location: PlaceLocation.APPROXIMATE, place: HALL },
          },
        },
      },
      listMock([HALL]),
    ]);
    fireEvent.click(await view.findByRole('button', { name: 'add' }));
    fill(view, /^name/, 'Salle');
    fill(view, 'address1', ADDRESS.address1);
    fill(view, /^zipCode/, ADDRESS.zipCode);
    fill(view, /^city/, ADDRESS.city);
    click(view, 'save');

    await view.findByText('saved locationApproximate');
    await view.findByText('Salle');
  });

  it('requires a name, a zip code and a town', async () => {
    const view = renderPlaces([listMock([])]);
    fireEvent.click(await view.findByRole('button', { name: 'add' }));
    click(view, 'save');
    for (const error of ['nameRequired', 'zipCodeRequired', 'cityRequired']) await view.findByText(error);
    expect(view.getByRole('button', { name: 'locate' }).hasAttribute('disabled')).toBe(true);
  });

  it('saves the position chosen on the map', async () => {
    const view = await openHall([
      updateMock({ name: 'Salle', ...ADDRESS, address1: '2 rue Neuve', ...CAYENNE }, PlaceLocation.KEPT),
    ]);
    expect(mockMap.position).toEqual(NANTES);
    fill(view, 'address1', '2 rue Neuve');
    act(() => mockMap.onChange(CAYENNE));
    click(view, 'save');
    await view.findByText('saved');
  });

  it('shows the position found, and saves it', async () => {
    const view = await openHall([
      locateMock(ADDRESS, PlaceLocation.FOUND, CAYENNE),
      updateMock({ name: 'Salle', ...ADDRESS, ...CAYENNE }, PlaceLocation.KEPT),
    ]);
    click(view, 'locate');
    await view.findByText('locationFound');
    expect(mockMap.position).toEqual(CAYENNE);
    click(view, 'save');
    await view.findByText('saved');
  });

  it('does not keep the position of an address changed since the search', async () => {
    const view = await openHall([
      locateMock(ADDRESS, PlaceLocation.FOUND, CAYENNE),
      updateMock({ name: 'Salle', ...ADDRESS, city: 'Rezé', lat: null, lng: null }, PlaceLocation.FOUND),
    ]);
    click(view, 'locate');
    await view.findByText('locationFound');
    fill(view, /^city/, 'Rezé');
    click(view, 'save');
    await view.findByText('saved locationFound');
  });

  it('keeps the position when the address is not found', async () => {
    const view = await openHall([locateMock(ADDRESS, PlaceLocation.NOT_FOUND)]);
    click(view, 'locate');
    await view.findByText('locationNotFound');
    expect(mockMap.position).toEqual(NANTES);
  });

  it('keeps a country that is not in the list', async () => {
    const view = renderPlaces([
      listMock([{ ...HALL, country: 'PT' }]),
      updateMock({ name: 'Salle', ...ADDRESS, country: 'PT', ...NANTES }, PlaceLocation.KEPT),
      listMock([HALL]),
    ]);
    fireEvent.click(await view.findByRole('button', { name: 'edit' }));
    click(view, 'save');
    await view.findByText('saved');
  });

  it('keeps the form open when the server refuses the place', async () => {
    const view = await openHall([
      {
        request: {
          query: UpdatePlaceDocument,
          variables: { id: 1, input: { name: 'Salle', ...ADDRESS, ...NANTES } },
        },
        result: { errors: [new GraphQLError('placeCountryInvalid')] },
      },
    ]);
    click(view, 'save');
    await view.findByText('errors:placeCountryInvalid');
    expect(view.getByRole('button', { name: 'save' })).toBeTruthy();
  });

  it('deletes a place once confirmed only', async () => {
    const deleted = jest.fn(() => ({ data: { deletePlace: 1 } }));
    const view = renderPlaces([
      listMock([HALL]),
      { request: { query: DeletePlaceDocument, variables: { id: 1, moveToPlaceId: null } }, result: deleted },
      listMock([]),
    ]);
    fireEvent.click(await view.findByRole('button', { name: 'delete' }));
    await view.findByText('deleteMessage');
    click(view, 'cancel');
    await waitFor(() => expect(view.queryByText('deleteMessage')).toBeNull());
    expect(deleted).not.toHaveBeenCalled();

    click(view, 'delete');
    await view.findByText('deleteMessage');
    click(view, 'delete');
    await view.findByText('deleted');
    await view.findByText('noPlace');
  });

  describe('with a place used by distributions', () => {
    const openDialog = async (mocks: MockedResponse[], places = [MARKET, HALL]) => {
      const view = renderPlaces([listMock(places), ...mocks]);
      fireEvent.click((await view.findAllByRole('button', { name: 'delete' }))[0]);
      await view.findByText(/usedMessage/);
      return view;
    };
    const confirm = async (view: RenderResult) => {
      expect(view.getByRole('button', { name: 'moveAndDelete' }).hasAttribute('disabled')).toBe(true);
      fireEvent.mouseDown(view.getByLabelText(/moveTo/));
      expect(view.getAllByRole('option').map(({ textContent }) => textContent)).toEqual(['Salle (Nantes)']);
      fireEvent.click(view.getByRole('option'));
      click(view, 'moveAndDelete');
    };
    const moveMock = (result: MockedResponse['result']): MockedResponse => ({
      request: { query: DeletePlaceDocument, variables: { id: 2, moveToPlaceId: 1 } },
      result,
    });

    it('moves them to the chosen place', async () => {
      const view = await openDialog([moveMock({ data: { deletePlace: 2 } }), listMock([HALL])]);
      await confirm(view);
      await view.findByText('movedAndDeleted');
      await waitFor(() => expect(view.queryByText('Halle')).toBeNull());
    });

    it('says why they cannot be moved', async () => {
      const errors = [new GraphQLError('placeMoveSameDate')];
      const view = await openDialog([moveMock({ errors }), listMock([MARKET, HALL])]);
      await confirm(view);
      await view.findByText('errors:placeMoveSameDate');
      expect(view.getByText('Halle')).toBeTruthy();
    });

    it('asks for another place when there is none', async () => {
      const view = await openDialog([], [MARKET]);
      await view.findByText(/noOtherPlace/);
      expect(view.queryByRole('button', { name: 'moveAndDelete' })).toBeNull();
    });
  });

  it('says why a place cannot be deleted', async () => {
    const view = renderPlaces([
      listMock([HALL]),
      {
        request: { query: DeletePlaceDocument, variables: { id: 1, moveToPlaceId: null } },
        result: { errors: [new GraphQLError('placeUsedByDistributions')] },
      },
      listMock([{ ...HALL, isDeletable: false }]),
    ]);
    fireEvent.click(await view.findByRole('button', { name: 'delete' }));
    await view.findByText('deleteMessage');
    click(view, 'delete');
    await view.findByText('errors:placeUsedByDistributions');
    await view.findByText('notDeletable');
  });
});
