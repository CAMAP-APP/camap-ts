import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { formatDateFr } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { formatCurrency } from 'camap-common';
import React from 'react';
import { getAverageOrder, StatsDistribution } from './catalogStats.utils';

const NO_WRAP = { whiteSpace: 'nowrap' };

/** Commandes par distribution, pour voir leur évolution */
const DistributionsStatsTable = ({ distributions }: { distributions: StatsDistribution[] }) => {
  const { t } = useCamapTranslation({ t: 'catalog-stats' });
  const hasAbsences = distributions.some(({ absencesCount }) => absencesCount > 0);

  return (
    <TableContainer>
      <Table size="small" aria-label={t('distributions.title')}>
        <TableHead>
          <TableRow>
            <TableCell>{t('distributions.date')}</TableCell>
            <TableCell align="right">{t('distributions.orders')}</TableCell>
            <TableCell align="right">{t('distributions.amount')}</TableCell>
            <TableCell align="right">{t('distributions.average')}</TableCell>
            {hasAbsences && <TableCell align="right">{t('distributions.absences')}</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {distributions.map(({ distributionId, start, isPast, ordersCount, ordersTotal, absencesCount }) => {
            const average = getAverageOrder(ordersTotal, ordersCount);
            const date = formatDateFr(new Date(start), 'd MMM yyyy');
            return (
              <TableRow key={distributionId}>
                <TableCell sx={NO_WRAP}>{isPast ? date : t('distributions.upcoming', { date })}</TableCell>
                <TableCell align="right">{ordersCount}</TableCell>
                <TableCell align="right" sx={NO_WRAP}>
                  {formatCurrency(ordersTotal)}
                </TableCell>
                <TableCell align="right" sx={NO_WRAP}>
                  {average === null ? '–' : formatCurrency(average)}
                </TableCell>
                {hasAbsences && <TableCell align="right">{absencesCount}</TableCell>}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

export default DistributionsStatsTable;
