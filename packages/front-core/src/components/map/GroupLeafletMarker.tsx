import { Box, Card, CardActionArea, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import { icon } from 'leaflet';
import React from 'react';
import { Marker, Popup, Tooltip } from 'react-leaflet';
import { getCamapLogoUrl } from './groupMap.utils';
import { GroupOnMap } from './interfaces';

interface GroupLeafletMarkerProps {
  group: GroupOnMap;
  /** Larger, above the others and with the name of the group */
  isHighlighted?: boolean;
}

/** Every popup has the same size, whatever the logo and the length of the name */
const POPUP_WIDTH = 220;
const LOGO_HEIGHT = 120;
const NAME_LINES = 2;
const NAME_LINE_HEIGHT = 1.35;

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
      <StyledPopup minWidth={POPUP_WIDTH} maxWidth={POPUP_WIDTH}>
        <Card>
          <CardActionArea href={`/group/${group.id}`} title={group.name} sx={{ p: 1.5 }}>
            <Box
              display="flex"
              alignItems="center"
              justifyContent="center"
              height={LOGO_HEIGHT}
              p={1}
              mb={1}
              border="1px solid"
              borderColor="primary.main"
              borderRadius={1}
              bgcolor="white"
            >
              <Box
                component="img"
                src={group.image || getCamapLogoUrl()}
                alt=""
                sx={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            </Box>
            <Box
              display="flex"
              alignItems="center"
              justifyContent="center"
              height={`${NAME_LINES * NAME_LINE_HEIGHT}em`}
              fontSize={16}
            >
              <Typography
                component="span"
                fontSize="inherit"
                fontWeight="bold"
                lineHeight={NAME_LINE_HEIGHT}
                textAlign="center"
                color="text.primary"
                sx={{
                  display: '-webkit-box',
                  WebkitBoxOrient: 'vertical',
                  WebkitLineClamp: NAME_LINES,
                  overflow: 'hidden',
                  overflowWrap: 'anywhere',
                }}
              >
                {group.name}
              </Typography>
            </Box>
          </CardActionArea>
        </Card>
      </StyledPopup>
    </Marker>
  );
};

export default GroupLeafletMarker;
