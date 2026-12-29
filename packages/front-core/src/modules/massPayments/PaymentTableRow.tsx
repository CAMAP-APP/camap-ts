import { PaymentTypeId } from '@gql';
import { InputAdornment, Link, TableCell, TableRow, TextField, Typography } from '@mui/material';
import { formatDateFr, formatUserName } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { formatCurrency } from 'camap-common';
import { parseISO } from 'date-fns';
import { FastField, FastFieldProps } from 'formik';
import React from 'react';
import { getAmountDue, isAmountValid, LABEL_MAX_LENGTH, MassPaymentsSubscription } from './massPayments.utils';

interface Props {
  index: number;
  subscription: MassPaymentsSubscription;
  paymentTypes: PaymentTypeId[];
}

/** FastField : un groupe peut avoir des centaines de souscriptions, seule la cellule modifiée est réaffichée */
const PaymentTableRow = ({ index, subscription, paymentTypes }: Props) => {
  const { t } = useCamapTranslation({ t: 'mass-payments' });
  const { user, user2, balance } = subscription;
  const name = formatUserName(user);
  const amountDue = getAmountDue(balance);

  return (
    <TableRow>
      <TableCell>
        <Link href={`/contractAdmin/subscriptions/payments/${subscription.subscriptionId}`} target="_blank" rel="noopener">
          {name}
        </Link>
        {user2 && (
          <Typography variant="body2" color="text.secondary">
            {t(subscription.isSplit ? 'splitWith' : 'alternatedWith', { name: formatUserName(user2) })}
          </Typography>
        )}
      </TableCell>
      <TableCell>
        {t('period', {
          startDate: formatDateFr(parseISO(subscription.startDate)),
          endDate: formatDateFr(parseISO(subscription.endDate)),
        })}
      </TableCell>
      <TableCell
        align="right"
        sx={{ color: balance < 0 ? 'error.main' : 'success.main', fontWeight: 'bold', whiteSpace: 'nowrap' }}
      >
        {formatCurrency(balance)}
      </TableCell>
      <TableCell>
        <FastField name={`rows.${index}.type`}>
          {({ field }: FastFieldProps<PaymentTypeId>) => (
            <TextField
              {...field}
              select
              fullWidth
              size="small"
              SelectProps={{ native: true }}
              inputProps={{ 'aria-label': `${t('paymentType')} : ${name}` }}
            >
              {paymentTypes.map((type) => (
                <option key={type} value={type}>
                  {t(`type_${type}`)}
                </option>
              ))}
            </TextField>
          )}
        </FastField>
      </TableCell>
      <TableCell>
        <FastField name={`rows.${index}.label`}>
          {({ field }: FastFieldProps<string>) => (
            <TextField
              {...field}
              fullWidth
              size="small"
              inputProps={{ 'aria-label': `${t('label')} : ${name}`, maxLength: LABEL_MAX_LENGTH }}
            />
          )}
        </FastField>
      </TableCell>
      <TableCell>
        <FastField
          name={`rows.${index}.amount`}
          validate={(amount: number | '') => (isAmountValid(amount) ? undefined : t('invalidAmount'))}
          amountDue={amountDue}
        >
          {({ field, form, meta }: FastFieldProps<number | ''>) => (
            <TextField
              {...field}
              type="number"
              size="small"
              placeholder={amountDue.toString()}
              onClick={() => {
                if (field.value === '') form.setFieldValue(field.name, amountDue);
              }}
              error={!!meta.error}
              helperText={meta.error}
              inputProps={{ step: 0.01, 'aria-label': `${t('amount')} : ${name}` }}
              InputProps={{ endAdornment: <InputAdornment position="end">€</InputAdornment> }}
              sx={{ width: 140 }}
            />
          )}
        </FastField>
      </TableCell>
    </TableRow>
  );
};

export default React.memo(PaymentTableRow);
