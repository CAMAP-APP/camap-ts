import { latLng, point } from 'leaflet';
import {
  clusterGroups,
  formatDistance,
  getBoundsAround,
  locateGroups,
  sortGroups,
} from './groupMap.utils';

const NANTES = latLng(47.2184, -1.5536);
const CAYENNE = latLng(4.9224, -52.3135);

const group = (id: number, name: string, lat: number | null, lng: number | null) => ({
  id,
  name,
  placeId: id,
  place: { id, name: 'Halle', zipCode: '44000', city: 'Nantes', lat, lng },
});
const [near, far, overseas] = locateGroups([
  group(1, 'Zinnia', 47.22, -1.55),
  group(2, 'Épinard', 47.5, -1.9),
  group(3, 'Fenouil', 4.93, -52.32),
]);
const groups = [far, overseas, near];

describe('groupMap.utils', () => {
  it('leaves out a group without position, and keeps the equator', () => {
    const located = locateGroups([group(1, 'A', null, null), group(2, 'B', 0, 0)]);
    expect(located.map(({ id }) => id)).toEqual([2]);
  });

  it('sorts by distance around an address, by name otherwise', () => {
    expect(sortGroups(groups, NANTES)).toEqual([near, far, overseas]);
    expect(sortGroups(groups, CAYENNE)[0]).toBe(overseas);
    expect(sortGroups(groups)).toEqual([far, overseas, near]);
  });

  it('shows the address with its close groups only', () => {
    const bounds = getBoundsAround(NANTES, groups);
    expect(bounds?.contains(NANTES)).toBe(true);
    expect(bounds?.contains(far.position)).toBe(true);
    expect(bounds?.contains(overseas.position)).toBe(false);
    expect(getBoundsAround(latLng(-20.88, 55.45), groups)).toBeUndefined();
  });

  it('gathers the markers that would overlap', () => {
    const project = (scale: number) => (position: typeof NANTES) =>
      point(position.lng * scale, position.lat * scale);
    expect(clusterGroups(groups, project(10))).toEqual([[far, near], [overseas]]);
    expect(clusterGroups(groups, project(1000))).toEqual([[far], [overseas], [near]]);
  });

  it.each([
    [0, '0 m'],
    [850.4, '850 m'],
    [1149, '1,1 km'],
    [12_600, '13 km'],
  ])('formats %d meters', (distance, text) => expect(formatDistance(distance)).toBe(text));
});
