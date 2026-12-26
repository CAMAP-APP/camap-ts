import Block from '@components/utils/Block/Block';
import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useMyContractsQuery } from '@gql';
import { Alert, Box, Grid, Stack, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import MemberUnsettledSubscriptions from '../unsettledSubscriptions/MemberUnsettledSubscriptions.module';
import ArchivedContracts from './ArchivedContracts';
import Balance from './Balance';
import ContractCard from './ContractCard';

export interface MyContractsProps {
  groupId: number;
}

/** Page « Mes contrats » : l'essentiel de chaque contrat, le reste est sur sa page de détail */
const MyContracts = ({ groupId }: MyContractsProps) => {
  const { t } = useCamapTranslation({ t: 'my-contracts' });
  const { data, error } = useMyContractsQuery({ variables: { groupId }, fetchPolicy: 'network-only' });

  if (error) return <ApolloErrorAlert error={error} />;
  if (!data) return <CircularProgressBox />;

  const { userId, balance, membership, contracts } = data.myContracts;
  const currentContracts = contracts.filter(({ isEnded }) => !isEnded);
  const archivedContracts = contracts.filter(({ isEnded }) => isEnded);

  return (
    <Grid container spacing={3} mb={4}>
      <Grid item xs={12} md={8}>
        <Typography variant="h2" component="h1" gutterBottom>
          {t('title')}
        </Typography>
        {currentContracts.length === 0 && <Typography>{t('noContract')}</Typography>}
        <Stack spacing={2}>
          {currentContracts.map((contract) => (
            <ContractCard key={contract.id} contract={contract} />
          ))}
        </Stack>
        {archivedContracts.length > 0 && (
          <Box mt={4}>
            <ArchivedContracts contracts={archivedContracts} />
          </Box>
        )}
      </Grid>
      <Grid item xs={12} md={4}>
        <Stack spacing={2}>
          <Block title={t('globalBalance')}>
            <Balance amount={balance} variant="h4" />
            <Typography variant="body2" color="text.secondary">
              {t('since2023')}
            </Typography>
            <MemberUnsettledSubscriptions groupId={groupId} userId={userId} isOwnPage />
          </Block>
          {membership && (
            <Block title={t('membership')}>
              <Alert severity={membership.isValid ? 'success' : 'error'} variant="standard">
                {t(membership.isValid ? 'membershipValid' : 'membershipToRenew', { period: membership.periodName })}
              </Alert>
            </Block>
          )}
        </Stack>
      </Grid>
    </Grid>
  );
};

export default MyContracts;
