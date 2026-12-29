import { Box, styled, Typography } from '@mui/material';
import { LatLng } from 'leaflet';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { formatDistance, getGroupDistance } from './groupMap.utils';
import { GroupOnMap } from './interfaces';

const GroupLink = styled('a')(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: theme.spacing(1.5),
  minHeight: 88,
  padding: theme.spacing(1),
  marginBottom: theme.spacing(1),
  border: '1px solid #DDD',
  borderLeft: `4px solid ${theme.palette.primary.main}`,
  borderRadius: 8,
  backgroundColor: 'white',

  '&, &:hover, &:focus': {
    color: 'inherit',
    textDecoration: 'none',
  },
  '&:hover, &:focus': {
    backgroundColor: '#eee5d6',
  },
}));

const GroupLogo = styled('img')(() => ({
  flexShrink: 0,
  width: 72,
  height: 72,
  objectFit: 'contain',
}));

interface GroupMapListProps {
  address?: LatLng;
  groups: GroupOnMap[];
  onHighlight: (group?: GroupOnMap) => void;
}

const GroupMapList = ({ address, groups, onHighlight }: GroupMapListProps) => {
  const { t } = useTranslation(['groupMap/default']);

  if (groups.length === 0) {
    return (
      <Box textAlign="center" py={2}>
        <Typography fontWeight="bold">{t('noGroupHere')}</Typography>
        <Typography variant="body2">{t('tryToMoveOrSearch')}</Typography>
      </Box>
    );
  }

  return (
    <>
      <Typography
        fontWeight="bold"
        color="primary.contrastText"
        bgcolor="primary.main"
        borderRadius={1}
        px={1.5}
        py={1}
        mb={1}
        // stays above the groups while they scroll
        position={{ md: 'sticky' }}
        top={0}
        zIndex={1}
      >
        {t('visibleGroups', { count: groups.length })}
      </Typography>
      {groups.map((group) => {
        const { address1, address2, zipCode, city } = group.place;
        const lines = [address1, address2, [zipCode, city].filter(Boolean).join(' ')];
        return (
          <GroupLink
            key={group.id}
            href={`/group/${group.id}`}
            target="_blank"
            rel="noreferrer"
            onMouseEnter={() => onHighlight(group)}
            onMouseLeave={() => onHighlight(undefined)}
            onFocus={() => onHighlight(group)}
            onBlur={() => onHighlight(undefined)}
          >
            {/* up to 200 groups: a logo is only requested once it is visible in the list.
                `loading` stays before `src`, some browsers request the image as soon as `src` is set */}
            {group.image && <GroupLogo loading="lazy" alt="" src={group.image} />}
            <Box flexGrow={1} minWidth={0}>
              <Typography fontWeight="bold">{group.name}</Typography>
              {lines.filter(Boolean).map((line) => (
                <Typography key={line} variant="body2">
                  {line}
                </Typography>
              ))}
            </Box>
            {address && (
              <Typography fontWeight="bold" color="success.main" whiteSpace="nowrap">
                {formatDistance(getGroupDistance(group, address))}
              </Typography>
            )}
          </GroupLink>
        );
      })}
    </>
  );
};

export default GroupMapList;
