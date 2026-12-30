import { MockedProvider } from '@apollo/client/testing';
import { cleanup, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import VendorLayout from './VendorLayout';

jest.mock('@utils/hooks/use-camap-translation', () => {
  const t = (key: string) => key;
  return { useCamapTranslation: () => ({ tVendorDash: t }) };
});
// react-leaflet is an ES module, and the map needs a real layout
const mockMarker = jest.fn((_props: { icon?: { options: { iconUrl: string } } }) => null);
jest.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TileLayer: () => null,
  Marker: (props: Parameters<typeof mockMarker>[0]) => mockMarker(props),
}));

const VENDOR = {
  id: 3,
  name: 'Ferme du test',
  showEmail: false,
  showPhone: false,
  zipCode: '44000',
  city: 'Nantes',
  lat: 47.22,
  lng: -1.55,
};

describe('VendorLayout', () => {
  beforeEach(() => mockMarker.mockClear());
  afterEach(cleanup);

  const getMarkerProps = (image?: string) => {
    render(
      <MockedProvider>
        <MemoryRouter>
          <VendorLayout vendor={{ ...VENDOR, image }} tabs={[]} />
        </MemoryRouter>
      </MockedProvider>,
    );
    expect(mockMarker).toHaveBeenCalled();
    return mockMarker.mock.calls[0][0];
  };

  // an undefined icon replaces the default one, and Leaflet fails
  it('gives no icon to the map for a vendor without logo', () => {
    expect(getMarkerProps()).toEqual({ position: { lat: 47.22, lng: -1.55 } });
  });

  it('shows the logo of the vendor on the map', () => {
    expect(getMarkerProps('/logo.png').icon?.options.iconUrl).toBe('/logo.png');
  });
});
