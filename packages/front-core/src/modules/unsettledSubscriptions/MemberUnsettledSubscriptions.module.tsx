import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useMemberUnsettledSubscriptionsQuery } from '@gql';
import { Box, Chip, Link, Table, TableBody, TableCell, TableRow, Typography } from '@mui/material';
import { formatDateFr } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { formatCurrency } from 'camap-common';
import { parseISO } from 'date-fns';
import React from 'react';

export interface MemberUnsettledSubscriptionsProps {
  groupId: number;
  userId: number;
}

/** Contrats d'un membre dont le solde est négatif ; rien n'est affiché s'il n'y en a pas */
const MemberUnsettledSubscriptions = ({ groupId, userId }: MemberUnsettledSubscriptionsProps) => {
  const { t } = useCamapTranslation({ t: 'unsettled-subscriptions' });
  const { data, error } = useMemberUnsettledSubscriptionsQuery({
    variables: { groupId, userId },
    fetchPolicy: 'network-only',
  });

  if (error) return <ApolloErrorAlert error={error} />;
  if (!data || data.memberUnsettledSubscriptions.length === 0) return null;

  return (
    <Box mt={2}>
      <Typography fontWeight="bold">{t('memberTitle')}</Typography>
      <Table size="small" aria-label={t('memberTitle')}>
        <TableBody>
          {data.memberUnsettledSubscriptions.map((subscription) => {
            const label = `${subscription.catalogName} - ${subscription.vendorName}`;
            return (
              <TableRow key={subscription.id}>
                <TableCell sx={{ pl: 0 }}>
                  {subscription.canManagePayments ? (
                    <Link href={`/contractAdmin/subscriptions/payments/${subscription.id}`}>{label}</Link>
                  ) : (
                    label
                  )}
                  <Typography variant="body2" color="text.secondary">
                    {t('period', {
                      startDate: formatDateFr(parseISO(subscription.startDate)),
                      endDate: formatDateFr(parseISO(subscription.endDate)),
                    })}
                  </Typography>
                  {subscription.isEnded && <Chip size="small" label={t('ended')} />}
                </TableCell>
                <TableCell
                  align="right"
                  sx={{ pr: 0, color: 'error.main', fontWeight: 'bold', whiteSpace: 'nowrap' }}
                >
                  {formatCurrency(subscription.balance)}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Box>
  );
};

export default MemberUnsettledSubscriptions;
