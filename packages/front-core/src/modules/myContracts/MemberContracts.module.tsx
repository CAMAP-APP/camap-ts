import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useMemberContractsQuery } from '@gql';
import { Box, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import { MyContract } from './ContractCard';
import ContractCards from './ContractCards';
import ContractDetailsDialog from './ContractDetailsDialog';
import EndedContracts from './EndedContracts';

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

  const onClose = () => {
    setOpenedContract(null);
    // les absences modifiées dans la fenêtre peuvent changer le solde
    refetch();
  };

  return (
    <>
      {data.memberContracts.length === 0 && <Typography>{t('noContract')}</Typography>}
      <ContractCards contracts={data.memberContracts} onOpen={setOpenedContract} />
      <Box mt={3}>
        <EndedContracts groupId={groupId} userId={userId} />
      </Box>
      {openedContract && <ContractDetailsDialog contract={openedContract} userId={userId} onClose={onClose} />}
    </>
  );
};

export default MemberContracts;
