import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useEndedContractsQuery } from '@gql';
import {
  Link,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
} from '@mui/material';
import { formatDateFr } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { parseISO } from 'date-fns';
import React from 'react';
import Balance from './Balance';
import { MyContract } from './ContractCard';
import ContractDetailsDialog from './ContractDetailsDialog';

export interface EndedContractsTableProps {
  groupId: number;
  userId: number;
  /** Page personnelle du membre : lien vers ses paiements */
  isOwnPage?: boolean;
}

const EndedContractsTable = ({ groupId, userId, isOwnPage = false }: EndedContractsTableProps) => {
  const { t } = useCamapTranslation({ t: 'my-contracts' });
  const [page, setPage] = React.useState(0);
  const [openedContract, setOpenedContract] = React.useState<MyContract | null>(null);
  const { data, previousData, error } = useEndedContractsQuery({ variables: { groupId, userId, page } });

  if (error) return <ApolloErrorAlert error={error} />;
  // la page précédente reste affichée pendant le chargement de la suivante
  const endedContracts = (data ?? previousData)?.endedContracts;
  if (!endedContracts) return <CircularProgressBox />;

  const { total, pageSize, contracts } = endedContracts;
  if (total === 0) return <Typography>{t('noEndedContract')}</Typography>;

  return (
    <>
      <TableContainer>
        <Table size="small" aria-label={t('endedTitle')}>
          <TableHead>
            <TableRow>
              <TableCell>{t('contract')}</TableCell>
              <TableCell>{t('periodTitle')}</TableCell>
              <TableCell align="right">{t('balance')}</TableCell>
              {isOwnPage && <TableCell />}
            </TableRow>
          </TableHead>
          <TableBody>
            {contracts.map((contract) => (
              <TableRow key={contract.id}>
                <TableCell>
                  <Link component="button" textAlign="left" onClick={() => setOpenedContract(contract)}>
                    {contract.catalogName} - {contract.vendorName}
                  </Link>
                </TableCell>
                <TableCell>
                  {t('period', {
                    startDate: formatDateFr(parseISO(contract.startDate)),
                    endDate: formatDateFr(parseISO(contract.endDate)),
                  })}
                </TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  <Balance amount={contract.balance} />
                </TableCell>
                {isOwnPage && (
                  <TableCell>
                    <Link href={`/history/subscriptionPayments/${contract.id}`}>{t('payments')}</Link>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {total > pageSize && (
        <TablePagination
          component="div"
          count={total}
          page={page}
          rowsPerPage={pageSize}
          rowsPerPageOptions={[]}
          onPageChange={(_, newPage) => setPage(newPage)}
          labelDisplayedRows={({ from, to, count }) => t('displayedRows', { from, to, total: count })}
          getItemAriaLabel={(type) => t(type === 'next' ? 'nextPage' : 'previousPage')}
        />
      )}
      {openedContract && (
        <ContractDetailsDialog contract={openedContract} userId={userId} onClose={() => setOpenedContract(null)} />
      )}
    </>
  );
};

export default EndedContractsTable;
