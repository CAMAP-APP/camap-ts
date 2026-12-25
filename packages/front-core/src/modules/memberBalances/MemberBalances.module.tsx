import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { MemberBalancesQuery, useMemberBalancesQuery } from '@gql';
import { Alert, Box, Button, Card, Grid, Link, Table, TableBody, TableCell, TableRow, Typography } from '@mui/material';
import { formatUserName } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { formatCurrency } from 'camap-common';
import React from 'react';

export interface MemberBalancesProps {
  groupId: number;
}

type MemberBalance = MemberBalancesQuery['memberBalances'][number];

interface BalancesCardProps {
  title: string;
  color: 'text.primary' | 'error.main' | 'success.main';
  members: MemberBalance[];
}

const BalancesCard = ({ title, color, members }: BalancesCardProps) => (
  <Grid item xs={12} md={4}>
    <Card variant="outlined">
      <Typography variant="h4" component="h2" p={2}>
        {title} ({members.length})
      </Typography>
      <Table size="small" aria-label={title}>
        <TableBody>
          {members.map((member) => (
            <TableRow key={member.userId}>
              <TableCell>
                <Link href={`/member/payments/${member.userId}`}>{formatUserName(member)}</Link>
              </TableCell>
              <TableCell align="right" sx={{ color, fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                {formatCurrency(member.balance)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  </Grid>
);

/** Soldes des membres du groupe, toujours à jour : ils sont calculés à l'affichage */
const MemberBalances = ({ groupId }: MemberBalancesProps) => {
  const { t } = useCamapTranslation({ t: 'member-balances' });
  const { data, error } = useMemberBalancesQuery({ variables: { groupId }, fetchPolicy: 'network-only' });

  if (error) return <ApolloErrorAlert error={error} />;
  if (!data) return <CircularProgressBox />;

  const members = data.memberBalances;
  return (
    <Box mb={4}>
      <Typography variant="h2" component="h1" gutterBottom>
        {t('title')}
      </Typography>
      <Alert severity="info" variant="standard" sx={{ mb: 2 }}>
        {t('since2023')}
      </Alert>
      <Grid container spacing={2}>
        <BalancesCard title={t('balanced')} color="text.primary" members={members.filter((m) => m.balance === 0)} />
        <BalancesCard title={t('inDebt')} color="error.main" members={members.filter((m) => m.balance < 0)} />
        <BalancesCard title={t('inCredit')} color="success.main" members={members.filter((m) => m.balance > 0)} />
      </Grid>
      <Box mt={3}>
        <Button variant="outlined" href="/member">
          {t('back')}
        </Button>
      </Box>
    </Box>
  );
};

export default MemberBalances;
