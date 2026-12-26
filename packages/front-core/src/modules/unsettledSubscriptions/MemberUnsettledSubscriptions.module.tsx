import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { MemberUnsettledSubscriptionsQuery, useMemberUnsettledSubscriptionsQuery } from '@gql';
import { Box, Chip, Link, Table, TableBody, TableCell, TableRow, Typography } from '@mui/material';
import { formatDateFr } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { formatCurrency } from 'camap-common';
import { parseISO } from 'date-fns';
import React from 'react';

export interface MemberUnsettledSubscriptionsProps {
  groupId: number;
  userId: number;
  /** Page personnelle du membre : les liens mènent à ses paiements, et non aux pages d'administration */
  isOwnPage?: boolean;
}

type MemberUnsettledSubscription = MemberUnsettledSubscriptionsQuery['memberUnsettledSubscriptions'][number];

const getPaymentsUrl = ({ id, canManagePayments }: MemberUnsettledSubscription, isOwnPage: boolean): string | null => {
  if (isOwnPage) return `/history/subscriptionPayments/${id}`;
  return canManagePayments ? `/contractAdmin/subscriptions/payments/${id}` : null;
};

/** Contrats d'un membre dont le solde est négatif ; rien n'est affiché s'il n'y en a pas */
const MemberUnsettledSubscriptions = ({ groupId, userId, isOwnPage = false }: MemberUnsettledSubscriptionsProps) => {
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
            const paymentsUrl = getPaymentsUrl(subscription, isOwnPage);
            return (
              <TableRow key={subscription.id}>
                <TableCell sx={{ pl: 0 }}>
                  {paymentsUrl ? <Link href={paymentsUrl}>{label}</Link> : label}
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
