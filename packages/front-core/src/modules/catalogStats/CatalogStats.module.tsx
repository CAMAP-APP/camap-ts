import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useCatalogStatsQuery } from '@gql';
import { Box, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { formatCurrency } from 'camap-common';
import { saveAs } from 'file-saver';
import React from 'react';
import SummaryCard from '../catalogSummary/SummaryCard';
import {
  buildDistributionsStatsCsv,
  buildProductsStatsCsv,
  countOrders,
  getAverageOrder,
} from './catalogStats.utils';
import DistributionsStatsTable from './DistributionsStatsTable';
import ProductsStatsTable from './ProductsStatsTable';
import StatsAccordion from './StatsAccordion';

export interface CatalogStatsProps {
  catalogId: number;
}

/** Ce qui a été commandé dans un catalogue : pour le producteur et pour le bilan de l'AMAP. Aucun nom d'adhérent. */
const CatalogStats = ({ catalogId }: CatalogStatsProps) => {
  const { t, tUnit } = useCamapTranslation({ t: 'catalog-stats', tUnit: 'unit' });
  const { data, error } = useCatalogStatsQuery({ variables: { catalogId }, fetchPolicy: 'network-only' });

  if (error) return <ApolloErrorAlert error={error} />;
  if (!data) return <CircularProgressBox />;

  const stats = data.catalogStats;
  const { catalogName, isClassic, ordersTotal, distributedTotal, products, distributions } = stats;
  const ordersCount = countOrders(distributions);
  const averageOrder = getAverageOrder(ordersTotal, ordersCount);
  const pastDistributionsCount = distributions.filter(({ isPast }) => isPast).length;

  const saveCsv = (csv: string, name: string) =>
    saveAs(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${name}-${catalogName}.csv`);

  const renderFigure = (title: string, value: string, detail: string) => (
    <SummaryCard title={title}>
      <Typography fontSize="1.5rem" fontWeight="bold">
        {value}
      </Typography>
      <Typography color="text.secondary">{detail}</Typography>
    </SummaryCard>
  );

  return (
    <Box display="flex" flexDirection="column" gap={3} mb={2}>
      <Typography variant="h3" component="h2">
        {t('title')}
      </Typography>

      <Box display="grid" gap={2} gridTemplateColumns={{ xs: '1fr', sm: 'repeat(2, 1fr)' }}>
        {renderFigure(
          t(isClassic ? 'figures.orders' : 'figures.ordersToDate'),
          formatCurrency(ordersTotal),
          t('figures.distributed', { amount: formatCurrency(distributedTotal) }),
        )}
        {renderFigure(
          t('figures.members'),
          String(stats.membersCount),
          t('figures.subscriptions', { count: stats.subscriptionsCount }),
        )}
        {renderFigure(
          t('figures.distributions'),
          String(distributions.length),
          t('figures.pastDistributions', { count: pastDistributionsCount }),
        )}
        {renderFigure(
          t('figures.averageOrder'),
          averageOrder === null ? '–' : formatCurrency(averageOrder),
          t('figures.ordersCount', { count: ordersCount }),
        )}
      </Box>

      <Box>
        <StatsAccordion
          defaultExpanded
          title={t('products.title')}
          exportLabel={t('products.export')}
          onExport={
            products.length > 0 ? () => saveCsv(buildProductsStatsCsv(stats, t, tUnit), t('products.fileName')) : undefined
          }
        >
          {products.length > 0 ? <ProductsStatsTable stats={stats} /> : <Typography>{t('products.none')}</Typography>}
        </StatsAccordion>
        <StatsAccordion
          title={t('distributions.title')}
          exportLabel={t('distributions.export')}
          onExport={
            distributions.length > 0
              ? () => saveCsv(buildDistributionsStatsCsv(stats, t), t('distributions.fileName'))
              : undefined
          }
        >
          {distributions.length > 0 ? (
            <DistributionsStatsTable distributions={distributions} />
          ) : (
            <Typography>{t('distributions.none')}</Typography>
          )}
        </StatsAccordion>
      </Box>
    </Box>
  );
};

export default CatalogStats;
