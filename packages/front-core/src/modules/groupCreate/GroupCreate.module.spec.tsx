import { MockedProvider, MockedResponse } from '@apollo/client/testing';
import { Position } from '@components/map/addressPosition.utils';
import { CreateGroupDocument, PlaceLocation } from '@gql';
import { act, cleanup, fireEvent, render, RenderResult, waitFor } from '@testing-library/react';
import { GraphQLError } from 'graphql';
import React from 'react';
import GroupCreate from './GroupCreate.module';
import { openPage } from './groupCreate.utils';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string) => key;
  return { useCamapTranslation: () => ({ t, tPosition: t }) };
});
jest.mock('react-i18next', () => {
  const t = (key: string) => key;
  return { useTranslation: () => ({ t }) };
});
// jsdom cannot open another page
jest.mock('./groupCreate.utils', () => ({ ...jest.requireActual('./groupCreate.utils'), openPage: jest.fn() }));
// The Leaflet map needs a real layout
let mockMap: { onChange: (position: Position) => void };
jest.mock('@components/map/PositionMap', () => ({
  __esModule: true,
  default: (props: typeof mockMap) => {
    mockMap = props;
    return null;
  },
}));

const SAINT_DENIS = { lat: -20.8789, lng: 55.4481 };
const PLACE = {
  name: 'Salle',
  address1: '1 rue de Paris',
  address2: '',
  zipCode: '97400',
  city: 'Saint-Denis',
  country: 'FR',
};

const createMock = (
  position: Position | { lat: null; lng: null },
  result: MockedResponse['result'],
): MockedResponse => ({
  request: {
    query: CreateGroupDocument,
    variables: { input: { name: 'AMAP', place: { ...PLACE, ...position } } },
  },
  result,
});
const createdAt = (location: PlaceLocation): MockedResponse['result'] => ({
  data: { createGroup: { __typename: 'CreateGroupResult', groupId: 12, location } },
});

describe('GroupCreate', () => {
  beforeEach(() => jest.mocked(openPage).mockClear());
  afterEach(cleanup);

  const renderForm = (mocks: MockedResponse[] = []) =>
    render(
      <MockedProvider mocks={mocks}>
        <GroupCreate />
      </MockedProvider>,
    );
  const create = (view: RenderResult) => fireEvent.click(view.getByRole('button', { name: 'create' }));
  const fillAll = (view: RenderResult) =>
    [
      [/^groupName/, 'AMAP'],
      [/^placeName/, PLACE.name],
      ['address1', PLACE.address1],
      [/^zipCode/, PLACE.zipCode],
      [/^city/, PLACE.city],
    ].forEach(([label, value]) =>
      fireEvent.change(view.getByLabelText(label), { target: { value } }),
    );

  it('opens the new group once its place is located by the server', async () => {
    const view = renderForm([createMock({ lat: null, lng: null }, createdAt(PlaceLocation.FOUND))]);
    fillAll(view);
    create(view);
    await waitFor(() => expect(openPage).toHaveBeenCalledWith('/group/created/12'));
    // no second group while the page opens
    expect(view.getByRole('button', { name: 'create' }).hasAttribute('disabled')).toBe(true);
  });

  it('sends the position chosen on the map', async () => {
    const view = renderForm([createMock(SAINT_DENIS, createdAt(PlaceLocation.KEPT))]);
    fillAll(view);
    act(() => mockMap.onChange(SAINT_DENIS));
    create(view);
    await waitFor(() => expect(openPage).toHaveBeenCalledWith('/group/created/12'));
  });

  it.each([
    [PlaceLocation.NOT_FOUND, 'locationNotFound'],
    [PlaceLocation.UNAVAILABLE, 'locationUnavailable'],
    [PlaceLocation.APPROXIMATE, 'locationApproximate'],
  ])('says that the position is to correct before opening the group: %s', async (location, message) => {
    const view = renderForm([createMock({ lat: null, lng: null }, createdAt(location))]);
    fillAll(view);
    create(view);
    await view.findByText(`created ${message} correctPosition`);
    expect(view.getByRole('link', { name: 'open' }).getAttribute('href')).toBe('/group/created/12');
    expect(view.queryByRole('button', { name: 'create' })).toBeNull();
    expect(openPage).not.toHaveBeenCalled();
  });

  it('requires the names, the zip code and the town', async () => {
    const view = renderForm();
    create(view);
    for (const error of ['groupNameRequired', 'nameRequired', 'zipCodeRequired', 'cityRequired']) {
      await view.findByText(error);
    }
    expect(openPage).not.toHaveBeenCalled();
  });

  it('keeps the form when the server refuses the group', async () => {
    const view = renderForm([
      createMock({ lat: null, lng: null }, { errors: [new GraphQLError('placeCountryInvalid')] }),
    ]);
    fillAll(view);
    create(view);
    await view.findByText('errors:placeCountryInvalid');
    expect(view.getByRole('button', { name: 'create' }).hasAttribute('disabled')).toBe(false);
    expect((view.getByLabelText(/^groupName/) as HTMLInputElement).value).toBe('AMAP');
    expect(openPage).not.toHaveBeenCalled();
  });
});
