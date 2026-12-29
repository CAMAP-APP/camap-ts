import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useGroupsOnMapQuery } from '@gql';
import { Box, CircularProgress, styled, Typography } from '@mui/material';
import { latLng, LatLng, LatLngBounds } from 'leaflet';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { MapContainer } from 'react-leaflet';
import AddressAutocomplete, { AddressSuggestion } from './AddressAutocomplete';
import { locateGroups, sortGroups } from './groupMap.utils';
import GroupMapList from './GroupMapList';
import GroupMapRoot from './GroupMapRoot';
import { GroupOnMap } from './interfaces';

/** Mainland France and Belgium */
const INITIAL_BOUNDS = new LatLngBounds([41.3, -5.2], [51.5, 9.6]);

/** Large screens: all fits in the window, above the banner of the test sites */
const Layout = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(2),
  maxWidth: 1400,
  margin: '0 auto',
  padding: theme.spacing(2, 0),
  gridTemplateColumns: 'minmax(0, 1fr)',
  gridTemplateRows: 'auto auto 50vh auto',
  gridTemplateAreas: '"logo" "search" "map" "list"',

  [theme.breakpoints.up('md')]: {
    height: 'calc(100vh - 40px)',
    minHeight: 480,
    gridTemplateColumns: 'minmax(0, 1fr) 360px',
    gridTemplateRows: 'auto minmax(0, 1fr) auto',
    gridTemplateAreas: '"map logo" "map list" "search list"',
  },
}));

/** Same header as the home page */
const HomeLink = styled('a')(({ theme }) => ({
  gridArea: 'logo',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: theme.spacing(2),

  '&, &:hover, &:focus': {
    color: 'inherit',
    textDecoration: 'none',
  },
  [theme.breakpoints.up('md')]: {
    justifyContent: 'flex-start',
  },
}));

const StyledMap = styled(MapContainer)(({ theme }) => ({
  gridArea: 'map',
  // keeps the layers of the map under the rest of the page
  isolation: 'isolate',
  borderRadius: 8,

  '&.leaflet-container .leaflet-popup a': {
    color: theme.palette.text.primary,
  },
  '& .group-cluster': {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '3px solid white',
    borderRadius: '50%',
    boxShadow: theme.shadows[3],
    color: 'white',
    backgroundColor: theme.palette.primary.main,
    fontSize: 16,
    fontWeight: 'bold',
  },
}));

export interface GroupMapProps {
  initLat?: number;
  initLng?: number;
  initAddress?: string;
}

const GroupMap = ({ initLat, initLng, initAddress }: GroupMapProps) => {
  const { t } = useTranslation(['groupMap/default']);
  const { data, loading, error } = useGroupsOnMapQuery();
  const [address, setAddress] = React.useState<LatLng | undefined>(
    initLat && initLng ? latLng(initLat, initLng) : undefined,
  );
  const [bounds, setBounds] = React.useState<LatLngBounds>(INITIAL_BOUNDS);
  const [highlightedGroup, setHighlightedGroup] = React.useState<GroupOnMap>();

  const groups = React.useMemo(() => locateGroups(data?.groupsOnMap ?? []), [data]);
  const visibleGroups = React.useMemo(
    () => sortGroups(groups.filter(({ position }) => bounds.contains(position)), address),
    [groups, bounds, address],
  );

  const onAddressChange = React.useCallback(
    ({ lat, lng }: AddressSuggestion) => setAddress(latLng(lat, lng)),
    [],
  );

  const renderList = () => {
    if (error) return <ApolloErrorAlert error={error} />;
    if (loading) {
      return (
        <Box textAlign="center" py={2}>
          <CircularProgress />
        </Box>
      );
    }
    return (
      <GroupMapList address={address} groups={visibleGroups} onHighlight={setHighlightedGroup} />
    );
  };

  return (
    <Layout>
      <HomeLink href="/home" title={t('backToHome')}>
        <Box
          component="img"
          src={`/theme/${window._Camap.theme.id}/logo3.png`}
          alt=""
          height={{ xs: 72, md: 88 }}
        />
        <div>
          <Typography component="h1" fontSize="2rem" fontWeight="bold" lineHeight={1.1}>
            {window._Camap.theme.name}
          </Typography>
          <Typography fontWeight="bold" lineHeight={1.2} whiteSpace="pre-line">
            {t('tagline')}
          </Typography>
        </div>
      </HomeLink>
      <Box gridArea="search" bgcolor="white">
        <AddressAutocomplete
          initialValue={initAddress}
          label={t('findAGroupCloseBy')}
          onChange={onAddressChange}
        />
      </Box>
      <StyledMap bounds={INITIAL_BOUNDS} zoomControl={false}>
        <GroupMapRoot
          address={address}
          groups={groups}
          highlightedGroup={highlightedGroup}
          onBoundsChange={setBounds}
        />
      </StyledMap>
      <Box gridArea="list" overflow={{ md: 'auto' }}>
        {renderList()}
      </Box>
    </Layout>
  );
};

export default GroupMap;
