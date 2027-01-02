import { Box, Button, TextField, Typography } from '@mui/material';
import { formatDateFr } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import { CatalogDate, getStart } from './catalogDistributions.utils';

const INTERVALS = [2, 3, 4, 5, 6];

interface IntervalSelectorProps {
  /** Dates qui peuvent commencer la série */
  dates: CatalogDate[];
  disabled: boolean;
  onApply: (first: CatalogDate, weeks: number) => void;
}

/** « Toutes les [2] semaines à partir du [date] » */
const IntervalSelector = ({ dates, disabled, onApply }: IntervalSelectorProps) => {
  const { t } = useCamapTranslation({ t: 'catalog-distributions' });
  const [weeks, setWeeks] = React.useState(INTERVALS[0]);
  const [firstId, setFirstId] = React.useState<number>();
  // la date choisie peut ne plus être proposée après un enregistrement
  const first = dates.find(({ multiDistribId }) => multiDistribId === firstId) ?? dates[0];
  if (!first) return null;

  return (
    <Box display="flex" flexWrap="wrap" alignItems="center" gap={1} role="group" aria-label={t('interval.label')}>
      <Typography component="span">{t('interval.every')}</Typography>
      <TextField
        select
        size="small"
        disabled={disabled}
        value={weeks}
        onChange={({ target }) => setWeeks(Number(target.value))}
        SelectProps={{ native: true }}
        inputProps={{ 'aria-label': t('interval.weeksLabel') }}
      >
        {INTERVALS.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </TextField>
      <Typography component="span">{t('interval.from')}</Typography>
      <TextField
        select
        size="small"
        disabled={disabled}
        value={first.multiDistribId}
        onChange={({ target }) => setFirstId(Number(target.value))}
        SelectProps={{ native: true }}
        inputProps={{ 'aria-label': t('interval.firstLabel') }}
      >
        {dates.map((date) => (
          <option key={date.multiDistribId} value={date.multiDistribId}>
            {formatDateFr(getStart(date), 'EEE d MMM yyyy')}
          </option>
        ))}
      </TextField>
      <Button size="small" variant="outlined" disabled={disabled} onClick={() => onApply(first, weeks)}>
        {t('interval.apply')}
      </Button>
    </Box>
  );
};

export default IntervalSelector;
