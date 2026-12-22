import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import { formatCurrency, formatNumber } from 'camap-common';
import { useCamapTranslation } from '../../../utils/hooks/use-camap-translation';
import { ProductsSummary } from '../productsSummary';

export interface ProductsSummaryTableProps {
  summary: ProductsSummary;
}

/**
 * Liste globale des produits, présentée comme le bon de commande de camap-hx
 */
export const ProductsSummaryTable = ({ summary }: ProductsSummaryTableProps) => {
  const { t } = useCamapTranslation({
    tAL: 'attendance',
  });

  return (
    <Box mb={2}>
      <Table
        size="small"
        sx={{
          width: 'auto',
          '& th, & td': {
            border: 1,
            borderColor: (theme) => theme.palette.grey[400],
            fontSize: 12,
            lineHeight: 1.2,
            py: 0.25,
            px: 0.5,
          },
          '& thead th, & .total-row th': {
            fontWeight: 'bold',
          },
          '& .total-row': {
            bgcolor: (theme) => theme.palette.grey[300],
          },
        }}
      >
        <TableHead>
          <TableRow>
            <TableCell>{t('productsSummary.weightOrVolume')}</TableCell>
            <TableCell>{t('productsSummary.quantity')}</TableCell>
            <TableCell>{t('productsSummary.product')}</TableCell>
            <TableCell>{t('productsSummary.ref')}</TableCell>
            <TableCell>{t('productsSummary.unitPrice')}</TableCell>
            <TableCell>{t('productsSummary.total')}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {summary.lines.map((line, index) => (
            <TableRow key={index}>
              <TableCell>{line.weightOrVolume}</TableCell>
              <TableCell>{formatNumber(line.quantity)}</TableCell>
              <TableCell>{line.productName}</TableCell>
              <TableCell>{line.ref}</TableCell>
              <TableCell>{formatCurrency(line.unitPrice)}</TableCell>
              <TableCell>{formatCurrency(line.total)}</TableCell>
            </TableRow>
          ))}
          <TableRow className="total-row">
            <TableCell component="th" colSpan={5}>
              {t('productsSummary.total')}
            </TableCell>
            <TableCell component="th">{formatCurrency(summary.total)}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Box>
  );
};

export default ProductsSummaryTable;
