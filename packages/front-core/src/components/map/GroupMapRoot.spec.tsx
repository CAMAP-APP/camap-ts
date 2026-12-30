import { cleanup, fireEvent, render } from '@testing-library/react';
import { latLng, LatLng, latLngBounds, point } from 'leaflet';
import React from 'react';
import { locateGroups } from './groupMap.utils';
import GroupMapRoot from './GroupMapRoot';
import { GroupOnMap } from './interfaces';

const mockBounds = latLngBounds([0, 0], [1, 1]);
const mockMap = {
  setView: jest.fn(),
  fitBounds: jest.fn(),
  getZoom: () => 7,
  getBounds: () => mockBounds,
  project: ({ lat, lng }: LatLng) => point(lng * 100, lat * 100),
};
let mockMoveEnd: () => void;

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count: number }) => (options ? `${key} ${options.count}` : key),
  }),
}));
// The Leaflet map needs a real layout
jest.mock('react-leaflet', () => ({
  useMap: () => mockMap,
  useMapEvent: (_: string, handler: () => void) => {
    mockMoveEnd = handler;
  },
  Marker: (props: {
    title?: string;
    children?: React.ReactNode;
    eventHandlers?: { click: () => void };
  }) => (
    <div data-testid="marker" title={props.title} onClick={props.eventHandlers?.click}>
      {props.children}
    </div>
  ),
  Popup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Tooltip: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TileLayer: () => null,
  ZoomControl: () => null,
}));

const NANTES = latLng(47.2184, -1.5536);
const CAYENNE = latLng(4.9224, -52.3135);
const LA_REUNION = latLng(-20.8789, 55.4481);

const groupAt = (id: number, { lat, lng }: LatLng): GroupOnMap =>
  locateGroups([
    {
      id,
      name: `AMAP ${id}`,
      placeId: id,
      place: { id, name: 'Halle', zipCode: '44000', city: 'Nantes', lat, lng },
    },
  ])[0];

describe('GroupMapRoot', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window._Camap = { theme: { id: 'default' } } as typeof window._Camap;
  });
  afterEach(cleanup);

  const root = (props: Partial<React.ComponentProps<typeof GroupMapRoot>>) => (
    <GroupMapRoot groups={[]} onBoundsChange={jest.fn()} {...props} />
  );

  it('moves to each address, with its closest groups if there are some', () => {
    const groups = [groupAt(1, latLng(47.3, -1.6)), groupAt(2, latLng(4.93, -52.32))];
    const view = render(root({ groups }));
    expect(mockMap.fitBounds).not.toHaveBeenCalled();

    [NANTES, CAYENNE].forEach((address, index) => {
      view.rerender(root({ groups, address }));
      const [bounds] = mockMap.fitBounds.mock.calls[index];
      expect(bounds.contains(address)).toBe(true);
      expect(bounds.contains(groups[index].position)).toBe(true);
    });

    view.rerender(root({ groups, address: LA_REUNION }));
    expect(mockMap.fitBounds).toHaveBeenCalledTimes(2);
    expect(mockMap.setView).toHaveBeenCalledWith(LA_REUNION, 10, { animate: false });
  });

  it('gives the displayed area at the start and after each move', () => {
    const onBoundsChange = jest.fn();
    render(root({ onBoundsChange }));
    expect(onBoundsChange).toHaveBeenCalledTimes(1);
    mockMoveEnd();
    expect(onBoundsChange).toHaveBeenCalledTimes(2);
    expect(onBoundsChange).toHaveBeenLastCalledWith(mockBounds);
  });

  it('zooms on a set of close groups', () => {
    const groups = [groupAt(1, NANTES), groupAt(2, latLng(47.3, -1.6))];
    const view = render(root({ groups }));
    fireEvent.click(view.getByTitle('groupsHere 2'));
    const [bounds] = mockMap.fitBounds.mock.calls[0];
    groups.forEach(({ position }) => expect(bounds.contains(position)).toBe(true));
  });

  it('lists the groups of a same place, that no zoom can separate', () => {
    const view = render(root({ groups: [groupAt(1, NANTES), groupAt(2, NANTES)] }));
    fireEvent.click(view.getByTitle('groupsHere 2'));
    expect(mockMap.fitBounds).not.toHaveBeenCalled();
    expect(view.getByText('AMAP 2').getAttribute('href')).toBe('/group/2');
  });

  it('shows a popup with the logo of the group, or the one of Camap', () => {
    const groups = [{ ...groupAt(1, NANTES), image: '/file/logo.png' }, groupAt(2, CAYENNE)];
    const view = render(root({ groups }));
    const sources = ['AMAP 1', 'AMAP 2'].map((name) => {
      const link = view.getByText(name).closest('a');
      return link?.querySelector('img')?.getAttribute('src');
    });
    expect(sources).toEqual(['/file/logo.png', '/theme/default/logo3.png']);
  });

  it('adds a marker for the highlighted group, even inside a set', () => {
    const groups = [groupAt(1, NANTES), groupAt(2, latLng(47.3, -1.6))];
    const view = render(root({ groups, highlightedGroup: groups[1] }));
    expect(view.getAllByTestId('marker')).toHaveLength(2);
    view.getByText('AMAP 2');
  });
});
