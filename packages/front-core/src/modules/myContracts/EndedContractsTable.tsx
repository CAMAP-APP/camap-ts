import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useEndedContractsQuery } from '@gql';
import {
  FormControlLabel,
  Link,
  Switch,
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
import ContractBalance from './ContractBalance';
import { MyContract } from './ContractCard';
import ContractDetailsDialog from './ContractDetailsDialog';

export interface EndedContractsTableProps {
  groupId: number;
  userId: number;
  /** Page personnelle du membre : les liens mènent à ses paiements, et non aux pages d'administration */
  isOwnPage?: boolean;
}

const getPaymentsUrl = ({ id, canManagePayments }: MyContract, isOwnPage: boolean): string | null => {
  if (isOwnPage) return `/history/subscriptionPayments/${id}`;
  return canManagePayments ? `/contractAdmin/subscriptions/payments/${id}` : null;
};

const EndedContractsTable = ({ groupId, userId, isOwnPage = false }: EndedContractsTableProps) => {
  const { t } = useCamapTranslation({ t: 'my-contracts' });
  const [page, setPage] = React.useState(0);
  const [onlyUnbalanced, setOnlyUnbalanced] = React.useState(true);
  const [openedContract, setOpenedContract] = React.useState<MyContract | null>(null);
  const { data, previousData, error } = useEndedContractsQuery({ variables: { groupId, userId, page, onlyUnbalanced } });

  if (error) return <ApolloErrorAlert error={error} />;
  // la page précédente reste affichée pendant le chargement de la suivante
  const endedContracts = (data ?? previousData)?.endedContracts;
  if (!endedContracts) return <CircularProgressBox />;

  const { total, pageSize, contracts } = endedContracts;
  const rows = contracts.map((contract) => ({ contract, paymentsUrl: getPaymentsUrl(contract, isOwnPage) }));

  const onOnlyUnbalancedChange = (_: React.ChangeEvent<HTMLInputElement>, checked: boolean) => {
    setOnlyUnbalanced(checked);
    setPage(0);
  };

  return (
    <>
      <FormControlLabel
        control={<Switch checked={onlyUnbalanced} onChange={onOnlyUnbalancedChange} />}
        label={t(onlyUnbalanced ? 'unbalanced' : 'allContracts')}
      />
      {total === 0 && <Typography>{t(onlyUnbalanced ? 'noUnbalancedContract' : 'noEndedContract')}</Typography>}
      {total > 0 && (
        <TableContainer>
          <Table size="small" aria-label={t('endedTitle')}>
            <TableHead>
              <TableRow>
                <TableCell>{t('contract')}</TableCell>
                <TableCell>{t('periodTitle')}</TableCell>
                <TableCell align="right">{t('balance')}</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map(({ contract, paymentsUrl }) => (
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
                    <ContractBalance contract={contract} />
                  </TableCell>
                  <TableCell>{paymentsUrl && <Link href={paymentsUrl}>{t('payments')}</Link>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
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
