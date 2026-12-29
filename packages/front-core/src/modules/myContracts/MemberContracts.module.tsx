import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useMemberContractsQuery } from '@gql';
import { Box, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { reloadPage } from '@utils/url';
import React from 'react';
import { MyContract } from './ContractCard';
import ContractCards from './ContractCards';
import ContractDetailsDialog from './ContractDetailsDialog';
import EndedContracts from './EndedContracts';

export interface MemberContractsProps {
  groupId: number;
  userId: number;
}

const getBalances = (contracts: MyContract[]): string => contracts.map(({ id, balance }) => `${id}:${balance}`).join();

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

  const onClose = async () => {
    setOpenedContract(null);
    // les absences modifiées dans la fenêtre peuvent changer le solde
    const previousBalances = getBalances(data.memberContracts);
    // en cas d'échec, l'erreur est affichée depuis le hook
    const result = await refetch().catch(() => null);
    // le solde global de la fiche est écrit par camap-hx : il faut recharger la page
    if (result && getBalances(result.data.memberContracts) !== previousBalances) reloadPage();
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
