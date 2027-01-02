import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { formatCurrency } from 'camap-common';
import React from 'react';
import { formatPackaging, formatQuantity, getPercent, Stats } from './catalogStats.utils';

const NO_WRAP = { whiteSpace: 'nowrap' };

const ShareBar = ({ percent }: { percent: number }) => (
  <Box display="flex" alignItems="center" gap={1}>
    <Box aria-hidden sx={{ width: 80, height: 8, bgcolor: 'grey.200', borderRadius: 1, overflow: 'hidden', flexShrink: 0 }}>
      <Box sx={{ width: `${percent}%`, height: '100%', bgcolor: 'primary.main' }} />
    </Box>
    <span>{`${Math.round(percent)} %`}</span>
  </Box>
);

/** Commandes par produit, pour savoir lesquels fonctionnent */
const ProductsStatsTable = ({ stats }: { stats: Stats }) => {
  const { t, tUnit } = useCamapTranslation({ t: 'catalog-stats', tUnit: 'unit' });
  const { products, distributions, ordersTotal, subscriptionsCount, isClassic } = stats;

  return (
    <TableContainer>
      <Table size="small" aria-label={t('products.title')}>
        <TableHead>
          <TableRow>
            <TableCell>{t('products.name')}</TableCell>
            <TableCell align="right">{t('products.quantity')}</TableCell>
            <TableCell align="right">{t('products.distributedQuantity')}</TableCell>
            <TableCell align="right">{t('products.amount')}</TableCell>
            <TableCell>{t('products.amountShare')}</TableCell>
            <TableCell align="right">{t('products.subscriptions')}</TableCell>
            {/* dans un contrat classique, la commande est la même à chaque distribution */}
            {!isClassic && <TableCell align="right">{t('products.distributions')}</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {products.map((product) => {
            const packaging = formatPackaging(product, tUnit);
            return (
              <TableRow key={product.productId}>
                <TableCell sx={{ minWidth: 140 }}>
                  {product.name}
                  {(packaging || !product.active) && (
                    <Typography variant="body2" color="text.secondary">
                      {[packaging, product.active ? '' : t('products.inactive')].filter(Boolean).join(' – ')}
                    </Typography>
                  )}
                </TableCell>
                <TableCell align="right" sx={NO_WRAP}>
                  {formatQuantity(product, product.quantity, tUnit)}
                </TableCell>
                <TableCell align="right" sx={NO_WRAP}>
                  {formatQuantity(product, product.distributedQuantity, tUnit)}
                </TableCell>
                <TableCell align="right" sx={NO_WRAP}>
                  {formatCurrency(product.ordersTotal)}
                </TableCell>
                <TableCell sx={NO_WRAP}>
                  <ShareBar percent={getPercent(product.ordersTotal, ordersTotal)} />
                </TableCell>
                <TableCell align="right" sx={NO_WRAP}>
                  {t('products.countAndPercent', {
                    value: product.subscriptionsCount,
                    percent: Math.round(getPercent(product.subscriptionsCount, subscriptionsCount)),
                  })}
                </TableCell>
                {!isClassic && (
                  <TableCell align="right" sx={NO_WRAP}>
                    {`${product.distributionsCount} / ${distributions.length}`}
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

export default ProductsStatsTable;
