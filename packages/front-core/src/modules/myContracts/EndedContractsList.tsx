import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useEndedContractsQuery } from '@gql';
import { Box, FormControlLabel, Switch, TablePagination, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import { MyContract } from './ContractCard';
import ContractCards from './ContractCards';
import ContractDetailsDialog from './ContractDetailsDialog';
import { EndedContractsView, saveEndedContractsView } from './ended-contracts-url';

export interface EndedContractsListProps {
  groupId: number;
  userId: number;
  /** Page personnelle du membre : les liens mènent à ses paiements, et non aux pages d'administration */
  isOwnPage?: boolean;
  /** Affichage à retrouver, quand l'utilisateur revient sur la page */
  restoredView: EndedContractsView | null;
}

const getPaymentsUrl = ({ id, canManagePayments }: MyContract, isOwnPage: boolean): string | null => {
  if (isOwnPage) return `/history/subscriptionPayments/${id}`;
  return canManagePayments ? `/contractAdmin/subscriptions/payments/${id}` : null;
};

const scrollToList = (list: HTMLElement | null): void => list?.scrollIntoView();

const EndedContractsList = ({ groupId, userId, isOwnPage = false, restoredView }: EndedContractsListProps) => {
  const { t } = useCamapTranslation({ t: 'my-contracts' });
  const [view, setView] = React.useState<EndedContractsView>(restoredView ?? { page: 0, onlyUnbalanced: true });
  const { page, onlyUnbalanced } = view;
  const [openedContract, setOpenedContract] = React.useState<MyContract | null>(null);
  const { data, previousData, error } = useEndedContractsQuery({ variables: { groupId, userId, page, onlyUnbalanced } });

  React.useEffect(() => saveEndedContractsView(view), [view]);

  // la dernière page disparaît quand on solde son seul contrat
  const lastPage = data ? Math.max(0, Math.ceil(data.endedContracts.total / data.endedContracts.pageSize) - 1) : page;
  React.useEffect(() => {
    if (page > lastPage) setView({ page: lastPage, onlyUnbalanced });
  }, [page, lastPage, onlyUnbalanced]);

  if (error) return <ApolloErrorAlert error={error} />;
  // la page précédente reste affichée pendant le chargement de la suivante
  const endedContracts = (data ?? previousData)?.endedContracts;
  if (!endedContracts) return <CircularProgressBox />;

  const { total, pageSize, contracts } = endedContracts;

  const onOnlyUnbalancedChange = (_: React.ChangeEvent<HTMLInputElement>, checked: boolean) =>
    setView({ page: 0, onlyUnbalanced: checked });

  return (
    <Box ref={restoredView ? scrollToList : undefined} sx={{ scrollMarginTop: 80 }}>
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
          page={Math.min(page, lastPage)}
          rowsPerPage={pageSize}
          rowsPerPageOptions={[]}
          onPageChange={(_, newPage) => setView({ page: newPage, onlyUnbalanced })}
          labelDisplayedRows={({ from, to, count }) => t('displayedRows', { from, to, total: count })}
          getItemAriaLabel={(type) => t(type === 'next' ? 'nextPage' : 'previousPage')}
        />
      )}
      {openedContract && (
        <ContractDetailsDialog contract={openedContract} userId={userId} onClose={() => setOpenedContract(null)} />
      )}
    </Box>
  );
};

export default EndedContractsList;
