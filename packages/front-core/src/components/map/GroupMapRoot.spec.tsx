import { cleanup, render } from '@testing-library/react';
import { latLng } from 'leaflet';
import React from 'react';
import GroupMapRoot from './GroupMapRoot';

const mockMap = { setView: jest.fn(), fitBounds: jest.fn() };

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
// The Leaflet map needs a real layout
jest.mock('react-leaflet', () => ({
  useMap: () => mockMap,
  useMapEvent: () => mockMap,
  FeatureGroup: () => null,
  Marker: () => null,
  Popup: () => null,
  TileLayer: () => null,
  ZoomControl: () => null,
}));

const NANTES = latLng(47.2184, -1.5536);
const CAYENNE = latLng(4.9224, -52.3135);

describe('GroupMapRoot', () => {
  afterEach(cleanup);

  it('moves the map to each chosen address, even without group around', () => {
    const renderRoot = (addressCoord?: typeof NANTES) => (
      <GroupMapRoot addressCoord={addressCoord} groups={[]} fetchGroupsInsideBox={jest.fn()} />
    );
    const view = render(renderRoot());
    expect(mockMap.setView).not.toHaveBeenCalled();

    [NANTES, CAYENNE].forEach((address) => {
      view.rerender(renderRoot(address));
      expect(mockMap.setView).toHaveBeenLastCalledWith(address, 13, { animate: false });
    });
    expect(mockMap.setView).toHaveBeenCalledTimes(2);
  });
});
