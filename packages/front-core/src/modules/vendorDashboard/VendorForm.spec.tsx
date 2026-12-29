import { useUpdateVendorMutation } from '@gql';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import React from 'react';
import VendorForm from './VendorForm';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string) => key;
  return { useCamapTranslation: () => ({ tVendorDash: t }) };
});
jest.mock('../imageUploader/ImageUploader', () => ({
  __esModule: true,
  default: () => null,
  ImageUploaderContext: {},
}));
jest.mock('@gql', () => ({
  useGetVendorProfessionsQuery: () => ({ data: { getVendorProfessions: [] } }),
  useUpdateVendorMutation: jest.fn(),
  useVendorQuery: () => ({
    data: {
      vendor: {
        id: 3,
        name: 'Ferme du test',
        email: 'ferme@ferme.test',
        zipCode: '44000',
        city: 'Nantes',
        country: 'FR',
        companyNumber: '73282932000074',
        lat: 47.22,
        lng: -1.55,
      },
    },
  }),
}));

describe('VendorForm', () => {
  const update = jest.fn().mockResolvedValue({});

  beforeEach(() => {
    update.mockClear();
    (useUpdateVendorMutation as jest.Mock).mockReturnValue([update, {}]);
  });
  afterEach(cleanup);

  const submit = (changes: Record<string, string>) => {
    const view = render(<VendorForm vendorId={3} />);
    Object.entries(changes).forEach(([name, value]) => {
      const input = view.container.querySelector(`[name="${name}"]`);
      if (!input) throw new Error(`no field ${name}`);
      fireEvent.change(input, { target: { value } });
    });
    const form = view.container.querySelector('form');
    if (!form) throw new Error('no form');
    fireEvent.submit(form);
    return view;
  };

  it.each([
    ['the registered point', { city: 'Rezé' }, { city: 'Rezé', lat: 47.22, lng: -1.55 }],
    ['a point typed with commas', { lat: '4,92', lng: '-52,31' }, { lat: 4.92, lng: -52.31 }],
    ['no point', { lat: '', lng: ' ' }, { lat: null, lng: null }],
  ])('sends %s as numbers', async (_, changes, expected) => {
    submit(changes);
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(update.mock.calls[0][0].variables).toMatchObject({ vendorId: 3, ...expected });
  });

  it.each([
    [{ lat: '91' }, 'invalidLatitude'],
    [{ lng: 'abc' }, 'invalidLongitude'],
    [{ lng: '' }, 'coordinatesIncomplete'],
  ])('refuses %j', async (changes, message) => {
    const view = submit(changes);
    await view.findByText(message);
    expect(update).not.toHaveBeenCalled();
  });
});
