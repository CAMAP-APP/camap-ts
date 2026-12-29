import { OSM_TILE_URL } from '@utils/map';
import { icon, LeafletMouseEvent, Marker as LeafletMarker } from 'leaflet';
import React from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvent } from 'react-leaflet';
import { Position } from './groupPlaces.utils';

interface PlaceMapProps {
  position: Position | null;
  onChange: (position: Position) => void;
}

const FRANCE_CENTER = { lat: 46.5286, lng: 2.439 };
const FRANCE_ZOOM = 5;
const PLACE_ZOOM = 16;

const markerIcon = icon({ iconUrl: '/img/marker.svg', iconSize: [40, 40], iconAnchor: [20, 40] });

const PlaceMarker = ({ position, onChange }: PlaceMapProps) => {
  const map = useMap();
  const markerRef = React.useRef<LeafletMarker>(null);
  useMapEvent('click', ({ latlng }: LeafletMouseEvent) => {
    const { lat, lng } = latlng.wrap();
    onChange({ lat, lng });
  });

  // recentre la carte seulement si le point n'est plus visible (adresse cherchée)
  React.useEffect(() => {
    if (position && !map.getBounds().contains(position)) map.setView(position, PLACE_ZOOM);
  }, [map, position]);

  const onDragEnd = () => {
    if (!markerRef.current) return;
    const { lat, lng } = markerRef.current.getLatLng().wrap();
    onChange({ lat, lng });
  };

  if (!position) return null;
  return (
    <Marker ref={markerRef} position={position} icon={markerIcon} draggable eventHandlers={{ dragend: onDragEnd }} />
  );
};

/** Carte sur laquelle le lieu se place par un clic, ou en déplaçant le point */
const PlaceMap = ({ position, onChange }: PlaceMapProps) => (
  <MapContainer
    center={position ?? FRANCE_CENTER}
    zoom={position ? PLACE_ZOOM : FRANCE_ZOOM}
    style={{ width: '100%', height: 350 }}
  >
    <TileLayer
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      url={OSM_TILE_URL}
    />
    <PlaceMarker position={position} onChange={onChange} />
  </MapContainer>
);

export default PlaceMap;
