import { Position } from '@components/map/addressPosition.utils';
import { PlaceLocation, useLocateAddressLazyQuery, useUpdateVendorMutation } from '@gql';
import { act, cleanup, fireEvent, render, RenderResult, waitFor } from '@testing-library/react';
import React from 'react';
import VendorEdit from '../vendorEdit/VendorEdit.module';
import VendorForm from './VendorForm';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string) => key;
  return { useCamapTranslation: () => ({ t, tVendorDash: t }) };
});
jest.mock('../imageUploader/ImageUploader', () => ({
  __esModule: true,
  default: () => null,
  ImageUploaderContext: {},
}));
// The Leaflet map needs a real layout
let mockMap: { position: Position | null; onChange?: (position: Position) => void };
jest.mock('@components/map/PositionMap', () => ({
  __esModule: true,
  default: (props: typeof mockMap) => {
    mockMap = props;
    return null;
  },
}));
const mockVendor = {
  id: 3,
  name: 'Ferme du test',
  email: 'ferme@ferme.test',
  address1: '1 rue du Test',
  zipCode: '44000',
  city: 'Nantes',
  country: 'FR',
  companyNumber: '73282932000074',
  profession: 1 as number | null,
  lat: 47.22,
  lng: -1.55,
  longDesc: '<p><em>Ferme bio</em></p>',
};
jest.mock('@gql', () => ({
  ...jest.requireActual('@gql'),
  useGetVendorProfessionsQuery: () => ({
    data: { getVendorProfessions: [{ id: 1, name: 'Apiculteur' }] },
  }),
  useLocateAddressLazyQuery: jest.fn(),
  useUpdateVendorMutation: jest.fn(),
  useVendorQuery: () => ({ data: { vendor: mockVendor } }),
}));

const NANTES = { lat: 47.22, lng: -1.55 };
const CAYENNE = { lat: 4.92, lng: -52.31 };

describe('VendorForm', () => {
  const update = jest.fn().mockResolvedValue({ data: {} });
  const locate = jest.fn();

  beforeEach(() => {
    update.mockClear();
    locate.mockReset();
    locate.mockResolvedValue({ data: { locateAddress: { location: PlaceLocation.FOUND, ...CAYENNE } } });
    mockVendor.profession = 1;
    (useUpdateVendorMutation as jest.Mock).mockReturnValue([update, {}]);
    (useLocateAddressLazyQuery as jest.Mock).mockReturnValue([locate, {}]);
  });
  afterEach(cleanup);

  const getField = (view: RenderResult, name: string) => {
    const field = view.container.querySelector<HTMLInputElement>(`[name="${name}"]`);
    if (!field) throw new Error(`no field ${name}`);
    return field;
  };
  const fill = (view: RenderResult, name: string, value: string) =>
    fireEvent.change(getField(view, name), { target: { value } });
  const submit = (view: RenderResult) => {
    const form = view.container.querySelector('form');
    if (!form) throw new Error('no form');
    fireEvent.submit(form);
  };
  const expectSaved = async (expected: Record<string, unknown>) => {
    await waitFor(() => expect(update).toHaveBeenCalled());
    const { variables } = update.mock.calls[0][0];
    expect(variables).toMatchObject({ vendorId: 3, ...expected });
    // only for the form
    expect(variables).not.toHaveProperty('position');
    expect(variables).not.toHaveProperty('locatedAddress');
  };

  it('sends the registered position with a new address: the server moves it', async () => {
    const view = render(<VendorForm vendorId={3} />);
    expect(mockMap.position).toEqual(NANTES);
    fill(view, 'city', 'Rezé');
    submit(view);
    await expectSaved({ city: 'Rezé', ...NANTES });
  });

  it('saves the position chosen on the map', async () => {
    const view = render(<VendorForm vendorId={3} />);
    act(() => mockMap.onChange?.(CAYENNE));
    submit(view);
    await expectSaved(CAYENNE);
  });

  it('shows the position found, and saves it', async () => {
    const view = render(<VendorForm vendorId={3} />);
    fill(view, 'city', 'Cayenne');
    fireEvent.click(view.getByText('locate'));
    await view.findByText('locationFound');
    expect(locate.mock.calls[0][0].variables.address).toMatchObject({ zipCode: '44000', city: 'Cayenne' });
    expect(mockMap.position).toEqual(CAYENNE);
    submit(view);
    await expectSaved({ city: 'Cayenne', ...CAYENNE });
  });

  it('does not keep the position of an address changed since the search', async () => {
    const view = render(<VendorForm vendorId={3} />);
    fireEvent.click(view.getByText('locate'));
    await view.findByText('locationFound');
    fill(view, 'city', 'Rezé');
    expect(view.queryByText('locationFound')).toBeNull();
    submit(view);
    await expectSaved({ city: 'Rezé', lat: null, lng: null });
  });

  it('saves the description written in the editor, and resets it', async () => {
    const view = render(<VendorForm vendorId={3} />);
    const editor = view.getByLabelText('longDescription') as HTMLTextAreaElement;
    fireEvent.change(editor, { target: { value: '<p>Autre</p>' } });
    fireEvent.click(view.getByText('reset'));
    await waitFor(() => expect(editor.value).toBe(mockVendor.longDesc));
    fireEvent.change(editor, { target: { value: '<p><strong>Bio</strong></p>' } });
    submit(view);
    await expectSaved({ longDesc: '<p><strong>Bio</strong></p>' });
  });

  it('shows the formatted description when it cannot be edited', () => {
    const view = render(<VendorForm vendorId={3} readOnly />);
    expect(view.getByText('Ferme bio').tagName).toBe('EM');
    expect(view.queryByLabelText('longDescription')).toBeNull();
  });

  it('only shows the map of a vendor that cannot be edited', () => {
    const view = render(<VendorForm vendorId={3} readOnly />);
    expect(mockMap.position).toEqual(NANTES);
    expect(mockMap.onChange).toBeUndefined();
    expect(view.queryByText('locate')).toBeNull();
    expect(view.queryByText('saveChanges')).toBeNull();
  });

  describe('for a group', () => {
    it('locks the email unless the user may change it', async () => {
      const view = render(<VendorEdit vendorId={3} canEditEmail={false} />);
      expect(getField(view, 'email').disabled).toBe(true);
      view.getByText('emailLocked');
      fill(view, 'phone', '0240000000');
      submit(view);
      await expectSaved({ email: 'ferme@ferme.test', phone: '0240000000' });

      view.rerender(<VendorEdit vendorId={3} canEditEmail />);
      expect(getField(view, 'email').disabled).toBe(false);
      expect(view.queryByText('emailLocked')).toBeNull();
    });

    it('requires a profession, which the vendor may leave empty', async () => {
      mockVendor.profession = null;
      const view = render(<VendorEdit vendorId={3} canEditEmail />);
      submit(view);
      await view.findByText('professionRequired');
      expect(update).not.toHaveBeenCalled();
      view.unmount();

      submit(render(<VendorForm vendorId={3} />));
      await expectSaved({ profession: null });
    });

    it('warns about a disabled vendor', () => {
      const view = render(<VendorEdit vendorId={3} canEditEmail disabledReason="Contactez le support." />);
      view.getByText('disabled');
    });

    it('is read only for a disabled vendor', () => {
      const view = render(<VendorEdit vendorId={3} canEditEmail={false} readOnly disabledReason="Désactivé." />);
      view.getByText('disabled');
      view.getByText('readOnly');
      ['shared', 'claim', 'emailLocked', 'saveChanges', 'uploadMedia', 'locate'].forEach((text) =>
        expect(view.queryByText(text)).toBeNull(),
      );
      expect(view.container.querySelector('fieldset')?.disabled).toBe(true);
    });
  });
});
