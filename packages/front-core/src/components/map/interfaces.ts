import { GroupsOnMapQuery } from '@gql';
import { LatLng } from 'leaflet';

/** A group of the map, with the position of its place */
export type GroupOnMap = GroupsOnMapQuery['groupsOnMap'][number] & { position: LatLng };
