import { latLng, LatLng, latLngBounds, LatLngBounds, Point } from 'leaflet';
import { GroupsOnMapQuery } from '@gql';
import { getDistance } from '@utils/geo';
import { GroupOnMap } from './interfaces';

/** Closest groups shown around an address */
const CLOSEST_GROUPS = 3;
/** Beyond, in meters, a group is not « close » */
const MAX_DISTANCE = 100_000;
/** Markers closer than that, in pixels, are gathered */
const CLUSTER_RADIUS = 44;

export const getCamapLogoUrl = (): string => `/theme/${window._Camap.theme.id}/logo3.png`;

export const locateGroups = (groups: GroupsOnMapQuery['groupsOnMap']): GroupOnMap[] =>
  groups.flatMap((group) => {
    const { lat, lng } = group.place;
    if (typeof lat !== 'number' || typeof lng !== 'number') return [];
    return [{ ...group, position: latLng(lat, lng) }];
  });

/** In meters */
export const getGroupDistance = ({ position }: GroupOnMap, address: LatLng): number =>
  getDistance(address.lat, position.lat, address.lng, position.lng);

/** The closest first around an address, by name otherwise */
export const sortGroups = (groups: GroupOnMap[], address?: LatLng): GroupOnMap[] =>
  [...groups].sort((a, b) =>
    address
      ? getGroupDistance(a, address) - getGroupDistance(b, address)
      : a.name.localeCompare(b.name, 'fr'),
  );

/** Area showing the address and its closest groups; undefined if there is none around */
export const getBoundsAround = (
  address: LatLng,
  groups: GroupOnMap[],
): LatLngBounds | undefined => {
  const closest = sortGroups(groups, address)
    .slice(0, CLOSEST_GROUPS)
    .filter((group) => getGroupDistance(group, address) <= MAX_DISTANCE);
  if (closest.length === 0) return undefined;
  return latLngBounds([address, ...closest.map(({ position }) => position)]);
};

/** Gathers the groups whose markers would overlap */
export const clusterGroups = (
  groups: GroupOnMap[],
  project: (position: LatLng) => Point,
): GroupOnMap[][] => {
  const clusters: { center: Point; groups: GroupOnMap[] }[] = [];
  groups.forEach((group) => {
    const point = project(group.position);
    const cluster = clusters.find(({ center }) => center.distanceTo(point) < CLUSTER_RADIUS);
    if (cluster) cluster.groups.push(group);
    else clusters.push({ center: point, groups: [group] });
  });
  return clusters.map((cluster) => cluster.groups);
};

export const formatDistance = (distance: number): string => {
  if (distance >= 10_000) return `${Math.round(distance / 1000)} km`;
  if (distance >= 1000) return `${(distance / 1000).toFixed(1).replace('.', ',')} km`;
  return `${Math.round(distance)} m`;
};
