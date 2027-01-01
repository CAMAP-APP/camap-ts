import { MockedProvider, MockedResponse } from '@apollo/client/testing';
import { CreateVendorDocument, GetVendorProfessionsDocument, VendorAddressProblem } from '@gql';
import { Position } from '@components/map/addressPosition.utils';
import { act, cleanup, fireEvent, render, RenderResult, within } from '@testing-library/react';
import React from 'react';
import VendorCreate from './VendorCreate.module';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string) => key;
  return { useCamapTranslation: () => ({ t, tVendorDash: t }) };
});
// The Leaflet map needs a real layout
let mockMap: { onChange: (position: Position) => void };
jest.mock('@components/map/PositionMap', () => ({
  __esModule: true,
  default: (props: typeof mockMap) => {
    mockMap = props;
    return null;
  },
}));

const TEXTS = {
  name: 'Ferme du Test',
  email: 'ferme@ferme.test',
  address1: '1 rue du Test',
  zipCode: '97300',
  city: 'Cayenne',
  companyNumber: '73282932000074',
};

const professionsMock: MockedResponse = {
  request: { query: GetVendorProfessionsDocument },
  result: {
    data: { getVendorProfessions: [{ __typename: 'VendorProfession', id: 1, name: 'Apiculteur' }] },
  },
};

/** The variables are compared: without a point on the map, the server finds the coordinates. */
const createMock = (
  addressProblem: VendorAddressProblem,
  position: Position | { lat: null; lng: null } = { lat: null, lng: null },
): MockedResponse => ({
  request: {
    query: CreateVendorDocument,
    variables: {
      groupId: 7,
      input: {
        ...TEXTS,
        peopleName: '',
        showEmail: true,
        phone: '',
        showPhone: true,
        address2: '',
        country: 'FR',
        profession: 1,
        production2: null,
        production3: null,
        longDesc: '',
        linkText: '',
        linkUrl: '',
        ...position,
      },
    },
  },
  result: {
    data: {
      createVendor: {
        __typename: 'CreateVendorResult',
        vendorId: null,
        duplicate: null,
        addressProblem,
      },
    },
  },
});

const fillAndSubmit = async (view: RenderResult) => {
  await view.findByText('submit');
  Object.entries(TEXTS).forEach(([name, value]) => {
    const input = view.container.querySelector(`[name="${name}"]`);
    if (!input) throw new Error(`no field ${name}`);
    fireEvent.change(input, { target: { value } });
  });
  const profession = view.container.querySelector('[name="profession"]');
  const select = profession?.parentElement?.querySelector('[role="button"], [role="combobox"]');
  if (!select) throw new Error('no profession');
  fireEvent.mouseDown(select);
  fireEvent.click(within(await view.findByRole('listbox')).getByText('Apiculteur'));
  fireEvent.click(view.getByLabelText(/gdprConsent/));
  fireEvent.click(view.getByText('submit'));
};

describe('VendorCreate', () => {
  afterEach(cleanup);

  it.each([
    [VendorAddressProblem.NOT_FOUND, 'addressNotFound'],
    [VendorAddressProblem.UNAVAILABLE, 'geocodingFailed'],
  ])('keeps the form and explains the problem of address %s', async (problem, message) => {
    const view = render(
      <MockedProvider mocks={[professionsMock, createMock(problem)]}>
        <VendorCreate groupId={7} />
      </MockedProvider>,
    );
    await fillAndSubmit(view);

    await view.findByText(message);
    expect(view.container.querySelector<HTMLInputElement>('[name="city"]')?.value).toBe('Cayenne');
  });

  it('sends the point placed on the map', async () => {
    const cayenne = { lat: 4.92, lng: -52.31 };
    const view = render(
      <MockedProvider mocks={[professionsMock, createMock(VendorAddressProblem.UNAVAILABLE, cayenne)]}>
        <VendorCreate groupId={7} />
      </MockedProvider>,
    );
    await view.findByText('submit');
    act(() => mockMap.onChange(cayenne));
    await fillAndSubmit(view);
    // the answer of the mock: its variables are the expected ones
    await view.findByText('geocodingFailed');
  });
});
