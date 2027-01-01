import { CatalogDistributionLock } from '@gql';
import CamapIcon, { CamapIconId } from '@components/utils/CamapIcon';
import { MoreVert } from '@mui/icons-material';
import { Box, Checkbox, Chip, IconButton, Menu, MenuItem, Typography } from '@mui/material';
import { formatDateFr, formatTime } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import { CatalogDate, getStart } from './catalogDistributions.utils';

/** Déjà expliqués une seule fois, en haut de la page ou par la liste des dates passées */
const LOCKS_WITHOUT_TEXT = [CatalogDistributionLock.SUBSCRIPTIONS, CatalogDistributionLock.PAST];

interface CatalogDateRowProps {
  date: CatalogDate;
  catalogId: number;
  checked: boolean;
  /** Un contrat classique n'a pas de dates de commande à personnaliser */
  hasOrderDates: boolean;
  disabled: boolean;
  onToggle: () => void;
}

const CatalogDateRow = ({ date, catalogId, checked, hasOrderDates, disabled, onToggle }: CatalogDateRowProps) => {
  const { t } = useCamapTranslation({ t: 'catalog-distributions' });
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);
  const { multiDistribId, distributionId, end, placeName, ordersCount, lock } = date;
  const start = getStart(date);
  const isChanged = checked !== (distributionId !== null);
  const label = formatDateFr(start, 'EEEE d MMMM yyyy');
  const hasLockText = !!lock && !LOCKS_WITHOUT_TEXT.includes(lock);
  const lockId = `catalog-distribution-lock-${multiDistribId}`;

  return (
    <Box
      component="li"
      display="flex"
      alignItems="center"
      gap={1}
      sx={{
        borderBottom: 1,
        borderColor: 'divider',
        ...(isChanged && { bgcolor: 'action.selected' }),
      }}
    >
      <Checkbox
        checked={checked}
        disabled={disabled || !!lock}
        onChange={onToggle}
        inputProps={{ 'aria-label': label, ...(hasLockText && { 'aria-describedby': lockId }) }}
      />
      <Box
        flexGrow={1}
        display="flex"
        flexWrap="wrap"
        alignItems="center"
        columnGap={2}
        py={1}
        onClick={disabled || lock ? undefined : onToggle}
        sx={{ cursor: disabled || lock ? 'default' : 'pointer' }}
      >
        <Typography sx={{ minWidth: 110, fontWeight: checked ? 'bold' : undefined }}>
          {formatDateFr(start, 'EEE d MMM')}
        </Typography>
        <Typography color="text.secondary" sx={{ minWidth: 110 }}>
          {formatTime(start)} – {formatTime(new Date(end))}
        </Typography>
        <Typography color="text.secondary">{placeName}</Typography>
        {ordersCount > 0 && <Chip size="small" label={t('orders', { count: ordersCount })} />}
        {isChanged && (
          <Chip
            size="small"
            color={checked ? 'success' : 'warning'}
            label={t(checked ? 'willBeAdded' : 'willBeRemoved')}
          />
        )}
        {hasLockText && (
          <Typography id={lockId} variant="caption" color="text.secondary" sx={{ flexBasis: '100%' }}>
            {t(`locks.${lock}`)}
          </Typography>
        )}
      </Box>
      {distributionId !== null && (
        <>
          <IconButton aria-label={t('actions', { date: label })} onClick={(event) => setAnchor(event.currentTarget)}>
            <MoreVert />
          </IconButton>
          <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
            <MenuItem component="a" href={`/contractAdmin/orders/${catalogId}?d=${distributionId}`}>
              <CamapIcon id={CamapIconId.basket} sx={{ mr: 1 }} /> {t('seeOrders')}
            </MenuItem>
            {hasOrderDates && (
              <MenuItem component="a" href={`/distribution/edit/${distributionId}`}>
                <CamapIcon id={CamapIconId.clock} sx={{ mr: 1 }} /> {t('editOrderDates')}
              </MenuItem>
            )}
            <MenuItem component="a" href={`/distribution/shift/${distributionId}`}>
              <CamapIcon id={CamapIconId.calendar} sx={{ mr: 1 }} /> {t('postpone')}
            </MenuItem>
          </Menu>
        </>
      )}
    </Box>
  );
};

export default CatalogDateRow;
