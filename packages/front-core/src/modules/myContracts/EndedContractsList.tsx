import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useEndedContractsQuery } from '@gql';
import { FormControlLabel, Switch, TablePagination, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import { MyContract } from './ContractCard';
import ContractCards from './ContractCards';
import ContractDetailsDialog from './ContractDetailsDialog';

export interface EndedContractsListProps {
  groupId: number;
  userId: number;
  /** Page personnelle du membre : les liens mènent à ses paiements, et non aux pages d'administration */
  isOwnPage?: boolean;
}

const getPaymentsUrl = ({ id, canManagePayments }: MyContract, isOwnPage: boolean): string | null => {
  if (isOwnPage) return `/history/subscriptionPayments/${id}`;
  return canManagePayments ? `/contractAdmin/subscriptions/payments/${id}` : null;
};

const EndedContractsList = ({ groupId, userId, isOwnPage = false }: EndedContractsListProps) => {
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
      <ContractCards
        contracts={contracts}
        isOwnPage={isOwnPage}
        onOpen={setOpenedContract}
        getEnded={(contract) => ({ paymentsUrl: getPaymentsUrl(contract, isOwnPage) })}
      />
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

export default EndedContractsList;
