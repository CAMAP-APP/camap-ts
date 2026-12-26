import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useMemberContractsQuery } from '@gql';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import CsaCatalogSubscription from '../csaCatalog/CsaCatalogSubscription.module';
import { MyContract } from './ContractCard';
import ContractCards from './ContractCards';

export interface MemberContractsProps {
  groupId: number;
  userId: number;
}

/** Contrats de la fiche d'un membre : mêmes boîtes que « Mes contrats », le détail s'ouvre dans une fenêtre */
const MemberContracts = ({ groupId, userId }: MemberContractsProps) => {
  const { t } = useCamapTranslation({ t: 'my-contracts' });
  const [openedContract, setOpenedContract] = React.useState<MyContract | null>(null);
  const { data, error, refetch } = useMemberContractsQuery({
    variables: { groupId, userId },
    fetchPolicy: 'network-only',
  });

  if (error) return <ApolloErrorAlert error={error} />;
  if (!data) return <CircularProgressBox />;

  const currentContracts = data.memberContracts.filter(({ isEnded }) => !isEnded);
  const endedContracts = data.memberContracts.filter(({ isEnded }) => isEnded);

  const onClose = () => {
    setOpenedContract(null);
    // les absences modifiées dans la fenêtre peuvent changer le solde
    refetch();
  };

  return (
    <>
      {currentContracts.length === 0 && <Typography>{t('noContract')}</Typography>}
      <ContractCards contracts={currentContracts} onOpen={setOpenedContract} />
      {endedContracts.length > 0 && (
        <>
          <Typography variant="h4" mt={3} mb={1.5}>
            {t('recentlyEnded')}
          </Typography>
          <ContractCards contracts={endedContracts} onOpen={setOpenedContract} />
        </>
      )}
      {openedContract && (
        <Dialog open onClose={onClose} fullWidth maxWidth="md">
          <DialogTitle>
            {openedContract.catalogName} - {openedContract.vendorName}
          </DialogTitle>
          <DialogContent dividers>
            <CsaCatalogSubscription
              catalogId={openedContract.catalogId}
              userId={userId}
              subscriptionId={openedContract.id}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose}>{t('close')}</Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
};

export default MemberContracts;
