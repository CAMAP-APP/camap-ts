import { Card, CardActionArea, CardContent, CardMedia, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import { icon } from 'leaflet';
import React from 'react';
import { Marker, Popup, Tooltip } from 'react-leaflet';
import { GroupOnMap } from './interfaces';

interface GroupLeafletMarkerProps {
  group: GroupOnMap;
  /** Larger, above the others and with the name of the group */
  isHighlighted?: boolean;
}

const StyledPopup = styled(Popup)(() => ({
  '& .leaflet-popup-content-wrapper': {
    padding: 0,
    '& .leaflet-popup-content': {
      margin: 0,
    },
  },
  '& .leaflet-popup-close-button, & .leaflet-popup-tip-container': {
    display: 'none',
  },
}));

const MARKER_ICON = icon({
  iconUrl: '/img/marker.svg',
  iconSize: [40, 40],
  iconAnchor: [20, 40],
  popupAnchor: [0, -38],
});
const HIGHLIGHTED_ICON = icon({
  iconUrl: '/img/marker.svg',
  iconSize: [52, 52],
  iconAnchor: [26, 52],
  tooltipAnchor: [0, -50],
});

const GroupLeafletMarker = ({ group, isHighlighted = false }: GroupLeafletMarkerProps) => {
  if (isHighlighted) {
    return (
      <Marker
        position={group.position}
        icon={HIGHLIGHTED_ICON}
        zIndexOffset={10_000}
        interactive={false}
      >
        <Tooltip permanent direction="top">
          {group.name}
        </Tooltip>
      </Marker>
    );
  }

  return (
    <Marker position={group.position} icon={MARKER_ICON} title={group.name} alt={group.name}>
      <StyledPopup>
        <Card>
          <CardActionArea href={`/group/${group.id}`}>
            {group.image && (
              <CardMedia sx={{ height: 140, backgroundSize: 'contain' }} image={group.image} />
            )}
            <CardContent>
              <Typography component="span">{group.name}</Typography>
            </CardContent>
          </CardActionArea>
        </Card>
      </StyledPopup>
    </Marker>
  );
};

export default GroupLeafletMarker;
