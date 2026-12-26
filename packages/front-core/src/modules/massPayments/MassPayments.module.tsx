import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useMassPaymentsFormQuery, useRecordMassPaymentsMutation } from '@gql';
import { LoadingButton } from '@mui/lab';
import {
  Alert,
  Box,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { Form, Formik, FormikHelpers } from 'formik';
import React from 'react';
import { getRowKey, MassPaymentsValues, prefillAmounts, toFormValues, toPayments } from './massPayments.utils';
import PaymentTableRow from './PaymentTableRow';

export interface MassPaymentsProps {
  catalogId: number;
}

/** Saisie en une fois des paiements des souscriptions d'un catalogue */
const MassPayments = ({ catalogId }: MassPaymentsProps) => {
  const { t } = useCamapTranslation({ t: 'mass-payments' });
  const { data, error, refetch } = useMassPaymentsFormQuery({ variables: { catalogId }, fetchPolicy: 'network-only' });
  // l'erreur est affichée depuis recordError, onError évite un rejet non traité
  const [recordPayments, { data: recordData, error: recordError, reset }] = useRecordMassPaymentsMutation({
    onError: () => undefined,
  });

  const subscriptions = data?.massPaymentsForm.subscriptions;
  const defaultLabel = t('defaultLabel');
  const initialValues = React.useMemo(
    () => toFormValues(subscriptions ?? [], defaultLabel),
    [subscriptions, defaultLabel],
  );

  if (!data || !subscriptions) return error ? <ApolloErrorAlert error={error} /> : <CircularProgressBox />;

  const onSubmit = async (
    values: MassPaymentsValues,
    { resetForm }: FormikHelpers<MassPaymentsValues>,
  ): Promise<void> => {
    reset();
    const payments = toPayments(values);
    if (payments.length === 0) return;

    const result = await recordPayments({ variables: { catalogId, input: { payments } } });
    if (!result.data) return;
    // les paiements sont enregistrés : le formulaire est vidé même si les soldes ne peuvent pas être relus,
    // pour qu'ils ne soient pas saisis une seconde fois (l'erreur est affichée depuis la requête)
    resetForm();
    await refetch().catch(() => undefined);
  };

  const recordedCount = recordData?.recordMassPayments;

  return (
    <Box mb={4}>
      <Typography variant="h3" component="h2" gutterBottom>
        {t('title')}
      </Typography>
      {subscriptions.length === 0 ? (
        <Alert severity="info">{t('noSubscription')}</Alert>
      ) : (
        <Formik initialValues={initialValues} onSubmit={onSubmit} enableReinitialize>
          {({ values, setValues, isSubmitting, isValid, dirty }) => (
            <Form noValidate>
              <Box display="flex" flexWrap="wrap" alignItems="center" gap={2} mb={2}>
                <Typography>{t('prefillHelp')}</Typography>
                <Button variant="outlined" size="small" onClick={() => setValues(prefillAmounts(values, subscriptions))}>
                  {t('prefillAll')}
                </Button>
              </Box>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>{t('member')}</TableCell>
                      <TableCell>{t('subscription')}</TableCell>
                      <TableCell align="right">{t('balance')}</TableCell>
                      <TableCell>{t('paymentType')}</TableCell>
                      <Tooltip title={t('labelHelp')}>
                        <TableCell>{t('label')}</TableCell>
                      </Tooltip>
                      <TableCell>{t('amount')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {subscriptions.map((subscription, index) => (
                      <PaymentTableRow
                        key={getRowKey(subscription)}
                        index={index}
                        subscription={subscription}
                        paymentTypes={data.massPaymentsForm.paymentTypes}
                      />
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>

              <Box my={2} aria-live="polite">
                {recordError && <ApolloErrorAlert error={recordError} />}
                {recordedCount !== undefined && !dirty && (
                  <Alert severity="success">{t('recorded', { count: recordedCount })}</Alert>
                )}
                {error && <ApolloErrorAlert error={error} />}
              </Box>

              <Box display="flex" flexWrap="wrap" gap={2}>
                <LoadingButton
                  type="submit"
                  variant="contained"
                  loading={isSubmitting}
                  disabled={!isValid || toPayments(values).length === 0}
                >
                  {t('submit')}
                </LoadingButton>
                <Button variant="outlined" href={`/contractAdmin/subscriptions/${catalogId}`}>
                  {t('back')}
                </Button>
              </Box>
            </Form>
          )}
        </Formik>
      )}
    </Box>
  );
};

export default MassPayments;
