import { Link, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { formatDateFr } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { parseISO } from 'date-fns';
import React from 'react';
import Balance from './Balance';
import { MyContract } from './ContractCard';

interface Props {
  contracts: MyContract[];
}

const ArchivedContracts = ({ contracts }: Props) => {
  const { t } = useCamapTranslation({ t: 'my-contracts' });

  return (
    <>
      <Typography variant="h3" component="h2" gutterBottom>
        {t('archivedTitle')}
      </Typography>
      <TableContainer>
        <Table size="small" aria-label={t('archivedTitle')}>
          <TableHead>
            <TableRow>
              <TableCell>{t('contract')}</TableCell>
              <TableCell align="right">{t('balance')}</TableCell>
              <TableCell>{t('start')}</TableCell>
              <TableCell>{t('end')}</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {contracts.map(({ id, catalogId, catalogName, vendorName, balance, startDate, endDate }) => (
              <TableRow key={id}>
                <TableCell>
                  <Link href={`/subscriptions/contract/${catalogId}`}>
                    {catalogName} - {vendorName}
                  </Link>
                </TableCell>
                <TableCell align="right">
                  <Balance amount={balance} />
                </TableCell>
                <TableCell>{formatDateFr(parseISO(startDate))}</TableCell>
                <TableCell>{formatDateFr(parseISO(endDate))}</TableCell>
                <TableCell>
                  <Link href={`/history/subscriptionPayments/${id}`}>{t('payments')}</Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  );
};

export default ArchivedContracts;
