import ConfirmDialog from '@components/utils/ConfirmDialog/ConfirmDialog';
import { SubscriptionPaymentsQuery } from '@gql';
import {
  Box,
  Button,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { formatDateFr, formatUserName } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { formatCurrency } from 'camap-common';
import { parseISO } from 'date-fns';
import React from 'react';

/** Libellé donné par SubscriptionService.transferBalance() de camap-hx : seul lien avec l'autre moitié du transfert */
const BALANCE_TRANSFER_LABEL = /^Transfert du solde (?:sur|de) la souscription #(\d+)/;

interface Props {
  subscriptionId: number;
  share: SubscriptionPaymentsQuery['subscriptionPayments']['shares'][number];
  token?: string;
}

const PaymentsShare = ({ subscriptionId, share, token }: Props) => {
  const { t } = useCamapTranslation({ t: 'subscription-payments' });
  const [deletedPaymentId, setDeletedPaymentId] = React.useState<number | null>(null);
  const { userId, user, ordersTotal, balance, canTransferBalance, payments } = share;
  const name = formatUserName(user);
  const deletedPayment = payments.find(({ id }) => id === deletedPaymentId);
  const otherSubscriptionId = deletedPayment?.label.match(BALANCE_TRANSFER_LABEL)?.[1];

  return (
    <Box mb={4}>
      <Stack direction="row" flexWrap="wrap" gap={2} alignItems="center" justifyContent="space-between" mb={1}>
        <Typography variant="h4" component="h2">
          {name}
        </Typography>
        <Typography fontWeight="bold" sx={{ color: balance < 0 ? 'error.main' : 'success.main' }}>
          {t('balance', { amount: formatCurrency(balance) })}
        </Typography>
      </Stack>
      <TableContainer>
        <Table size="small" aria-label={name}>
          <TableHead>
            <TableRow>
              <TableCell>{t('date')}</TableCell>
              <TableCell>{t('type')}</TableCell>
              <TableCell>{t('label')}</TableCell>
              <TableCell align="right">{t('amount')}</TableCell>
              {token && <TableCell />}
            </TableRow>
          </TableHead>
          <TableBody>
            {payments.map(({ id, date, type, label, amount }) => (
              <TableRow key={id}>
                <TableCell>{formatDateFr(parseISO(date))}</TableCell>
                <TableCell>{type && t(`type_${type}`, { defaultValue: type })}</TableCell>
                <TableCell>{label}</TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  {formatCurrency(amount)}
                </TableCell>
                {token && (
                  <TableCell align="right">
                    {/* camap-hx refuse aussi de modifier un transfert : ses deux moitiés doivent garder le même montant */}
                    {!BALANCE_TRANSFER_LABEL.test(label) && (
                      <Button size="small" href={`/transaction/edit/${id}`}>
                        {t('edit')}
                      </Button>
                    )}
                    <Button size="small" color="error" onClick={() => setDeletedPaymentId(id)}>
                      {t('delete')}
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
            <TableRow>
              <TableCell colSpan={3} sx={{ fontWeight: 'bold' }}>
                {t('ordersTotal')}
              </TableCell>
              <TableCell align="right" sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                {formatCurrency(ordersTotal === 0 ? 0 : -ordersTotal)}
              </TableCell>
              {token && <TableCell />}
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>
      {token && (
        <Stack direction="row" flexWrap="wrap" gap={1} mt={1}>
          <Button
            variant="contained"
            size="small"
            href={`/contractAdmin/subscriptions/insertPayment/${subscriptionId}/${userId}`}
          >
            {t('insert')}
          </Button>
          {canTransferBalance && (
            <Button
              variant="outlined"
              size="small"
              title={t('transferHelp')}
              href={`/contractAdmin/subscriptions/balanceTransfer/${subscriptionId}/${userId}`}
            >
              {t('transfer')}
            </Button>
          )}
          <ConfirmDialog
            open={deletedPaymentId !== null}
            message={
              otherSubscriptionId ? t('deleteTransferConfirm', { subscriptionId: otherSubscriptionId }) : t('deleteConfirm')
            }
            confirmButtonLabel={t('delete')}
            cancelButtonLabel={t('cancel')}
            onCancel={() => setDeletedPaymentId(null)}
            onConfirm={() =>
              window.location.assign(`/transaction/delete/${deletedPaymentId}?token=${encodeURIComponent(token)}`)
            }
          />
        </Stack>
      )}
    </Box>
  );
};

export default PaymentsShare;
