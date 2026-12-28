import Block from '@components/utils/Block/Block';
import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useMyContractsQuery } from '@gql';
import { Alert, Box, Grid, Stack, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import Balance from './Balance';
import ContractCards from './ContractCards';
import EndedContracts from './EndedContracts';
import NotificationsBlock from './NotificationsBlock';
import RightsBlock from './RightsBlock';

export interface MyContractsProps {
  groupId: number;
}

/** Page « Mes contrats » : l'essentiel de chaque contrat, le reste est sur sa page de détail */
const MyContracts = ({ groupId }: MyContractsProps) => {
  const { t } = useCamapTranslation({ t: 'my-contracts' });
  const { data, error } = useMyContractsQuery({ variables: { groupId }, fetchPolicy: 'network-only' });

  if (error) return <ApolloErrorAlert error={error} />;
  if (!data) return <CircularProgressBox />;

  const { userId, balance, membership, rights, contracts } = data.myContracts;

  return (
    <Grid container spacing={3} mb={4}>
      <Grid item xs={12} md={8}>
        <Typography variant="h2" component="h1" gutterBottom>
          {t('title')}
        </Typography>
        {contracts.length === 0 && <Typography>{t('noContract')}</Typography>}
        <ContractCards contracts={contracts} isOwnPage />
        <Box mt={4}>
          <EndedContracts groupId={groupId} userId={userId} isOwnPage />
        </Box>
      </Grid>
      <Grid item xs={12} md={4}>
        <Stack spacing={2}>
          <Block title={t('globalBalance')}>
            <Balance amount={balance} variant="h4" />
            <Typography variant="body2" color="text.secondary">
              {t('globalBalanceHelp')}
            </Typography>
          </Block>
          {membership && (
            <Block title={t('membership')}>
              <Alert severity={membership.isValid ? 'success' : 'error'} variant="standard">
                {t(membership.isValid ? 'membershipValid' : 'membershipToRenew', { period: membership.periodName })}
              </Alert>
            </Block>
          )}
          <RightsBlock rights={rights} />
          <NotificationsBlock notifications={data.me.notifications} />
        </Stack>
      </Grid>
    </Grid>
  );
};

export default MyContracts;
