import { Box } from '@mui/material';
import { divIcon, latLngBounds } from 'leaflet';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Marker, Popup, useMap } from 'react-leaflet';
import { GroupOnMap } from './interfaces';

const SIZE = 44;
const MAX_ZOOM = 17;
/** Below, in meters, zooming does not separate the markers */
const SAME_PLACE_DISTANCE = 50;

interface GroupClusterMarkerProps {
  groups: GroupOnMap[];
}

/** Several groups too close to be told apart: a click zooms, or lists those of a same place */
const GroupClusterMarker = ({ groups }: GroupClusterMarkerProps) => {
  const { t } = useTranslation(['groupMap/default']);
  const map = useMap();
  const bounds = latLngBounds(groups.map(({ position }) => position));
  const isSamePlace =
    bounds.getSouthWest().distanceTo(bounds.getNorthEast()) < SAME_PLACE_DISTANCE;
  const label = t('groupsHere', { count: groups.length });

  const clusterIcon = React.useMemo(
    () =>
      divIcon({
        html: String(groups.length),
        className: 'group-cluster',
        iconSize: [SIZE, SIZE],
      }),
    [groups.length],
  );

  const zoomIn = () => {
    if (!isSamePlace) map.fitBounds(bounds, { padding: [60, 60], maxZoom: MAX_ZOOM });
  };

  return (
    <Marker
      position={bounds.getCenter()}
      icon={clusterIcon}
      title={label}
      eventHandlers={{ click: zoomIn }}
    >
      {isSamePlace && (
        <Popup>
          <b>{label}</b>
          <Box component="ul" sx={{ pl: 2, mb: 0 }}>
            {groups.map(({ id, name }) => (
              <li key={id}>
                <a href={`/group/${id}`}>{name}</a>
              </li>
            ))}
          </Box>
        </Popup>
      )}
    </Marker>
  );
};

export default GroupClusterMarker;
