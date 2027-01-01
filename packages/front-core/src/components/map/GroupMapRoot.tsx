import { OSM_TILE_URL } from '@utils/map';
import { icon, LatLng, LatLngBounds } from 'leaflet';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Marker, TileLayer, useMap, useMapEvent, ZoomControl } from 'react-leaflet';
import GroupClusterMarker from './GroupClusterMarker';
import GroupLeafletMarker from './GroupLeafletMarker';
import { clusterGroups, getBoundsAround } from './groupMap.utils';
import { GroupOnMap } from './interfaces';

/** Around an address without group nearby */
const ADDRESS_ZOOM = 10;
const MAX_ADDRESS_ZOOM = 14;

const HOME_ICON = icon({ iconUrl: '/img/home.svg', iconSize: [40, 40], iconAnchor: [20, 20] });

interface GroupMapRootProps {
  address?: LatLng;
  groups: GroupOnMap[];
  highlightedGroup?: GroupOnMap;
  onBoundsChange: (bounds: LatLngBounds) => void;
}

const GroupMapRoot = ({
  address,
  groups,
  highlightedGroup,
  onBoundsChange,
}: GroupMapRootProps) => {
  const { t } = useTranslation(['groupMap/default']);
  const map = useMap();
  const [zoom, setZoom] = React.useState(map.getZoom());

  React.useEffect(() => onBoundsChange(map.getBounds()), [map, onBoundsChange]);
  useMapEvent('moveend', () => {
    setZoom(map.getZoom());
    onBoundsChange(map.getBounds());
  });

  React.useEffect(() => {
    if (!address) return;
    const bounds = getBoundsAround(address, groups);
    if (!bounds) {
      map.setView(address, ADDRESS_ZOOM, { animate: false });
      return;
    }
    map.fitBounds(bounds, { padding: [50, 50], maxZoom: MAX_ADDRESS_ZOOM, animate: false });
  }, [map, address, groups]);

  const clusters = React.useMemo(
    () => clusterGroups(groups, (position) => map.project(position, zoom)),
    [map, groups, zoom],
  );

  return (
    <>
      <TileLayer
        attribution={`&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> – ${t('addressSources')}`}
        url={OSM_TILE_URL}
      />
      <ZoomControl zoomInTitle={t('zoomIn')} zoomOutTitle={t('zoomOut')} />
      {address && <Marker position={address} icon={HOME_ICON} />}
      {clusters.map((cluster) => {
        const key = cluster.map(({ id }) => id).join('-');
        return cluster.length === 1 ? (
          <GroupLeafletMarker key={key} group={cluster[0]} />
        ) : (
          <GroupClusterMarker key={key} groups={cluster} />
        );
      })}
      {highlightedGroup && (
        <GroupLeafletMarker
          key={`highlighted-${highlightedGroup.id}`}
          group={highlightedGroup}
          isHighlighted
        />
      )}
    </>
  );
};

export default GroupMapRoot;
