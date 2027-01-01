import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useCreateVendorMutation, useGetVendorProfessionsQuery, VendorAddressProblem } from '@gql';
import { LoadingButton } from '@mui/lab';
import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  FormHelperText,
  Grid,
  Link,
  Paper,
  Typography,
} from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { Form, Formik } from 'formik';
import React from 'react';
import * as yup from 'yup';
import {
  professionRequiredSchema,
  toVendorFormValues,
  toVendorInput,
  vendorBaseSchema,
  VendorFormValues,
} from '../vendorDashboard/vendorForm.schema';
import VendorFormFields from '../vendorDashboard/VendorFormFields';
import { getNewCatalogUrl, VENDOR_NAME_PARAM } from '../vendorSearch/vendorSearch.utils';
import VendorDuplicateAlert from './VendorDuplicateAlert';

export interface VendorCreateProps {
  groupId: number;
}

const ADDRESS_MESSAGES: Record<VendorAddressProblem, string> = {
  [VendorAddressProblem.NOT_FOUND]: 'addressNotFound',
  [VendorAddressProblem.UNAVAILABLE]: 'geocodingFailed',
};

type VendorCreateValues = VendorFormValues & { gdprConsent: boolean };

const validationSchema = yup.object({
  ...vendorBaseSchema,
  ...professionRequiredSchema,
  gdprConsent: yup.boolean().oneOf([true], 'gdprConsentRequired'),
});

/** Le nom cherché à l'étape précédente est repris dans la fiche. */
const getInitialValues = (): VendorCreateValues => ({
  ...toVendorFormValues(),
  name: new URLSearchParams(window.location.search).get(VENDOR_NAME_PARAM) ?? '',
  gdprConsent: false,
});

const VendorCreate = ({ groupId }: VendorCreateProps) => {
  const { t } = useCamapTranslation({ t: 'vendor-create' });
  const [initialValues] = React.useState(getInitialValues);
  const {
    data: professionsData,
    loading: professionsLoading,
    error: professionsError,
  } = useGetVendorProfessionsQuery();
  // l'erreur est affichée depuis createError, onError évite un rejet non traité
  const [createVendor, { data, error: createError, reset }] = useCreateVendorMutation({
    onError: () => undefined,
  });

  const onSubmit = async (values: VendorCreateValues): Promise<void> => {
    reset();

    const { gdprConsent, ...vendorValues } = values;
    const { profession, ...input } = toVendorInput(vendorValues);
    if (profession === null) return;

    const result = await createVendor({
      variables: { groupId, input: { ...input, profession } },
    });
    const vendorId = result.data?.createVendor.vendorId;
    if (vendorId) window.location.assign(getNewCatalogUrl(vendorId));
  };

  if (professionsLoading) return <CircularProgressBox />;
  if (professionsError) return <ApolloErrorAlert error={professionsError} />;

  const duplicate = data?.createVendor.duplicate;
  const addressProblem = data?.createVendor.addressProblem;
  const isCreated = !!data?.createVendor.vendorId;

  return (
    <Paper sx={{ maxWidth: 1000, mx: 'auto', mb: 4, p: 2 }}>
      <Typography variant="h5" component="h1" gutterBottom>
        {t('title')}
      </Typography>

      <Formik initialValues={initialValues} validationSchema={validationSchema} onSubmit={onSubmit}>
        {({ values, errors, touched, isSubmitting, isValid, submitCount, handleChange }) => (
          <Form noValidate>
            <Grid container spacing={2}>
              <VendorFormFields professions={professionsData?.getVendorProfessions ?? []} professionRequired />

              <Grid item xs={12}>
                <Alert severity="info" variant="standard">
                  <Typography variant="body2" paragraph>
                    {t('gdprCommitment')}
                  </Typography>
                  <Typography variant="body2" paragraph>
                    {t('gdprRights')}
                  </Typography>
                  <Typography variant="body2" paragraph>
                    {t('gdprPublicPage')}
                  </Typography>
                  <Link href="https://wiki.amap44.org/fr/LEGAL/RGPD" target="_blank" rel="noopener noreferrer">
                    {t('gdprLink')}
                  </Link>
                </Alert>
                <FormControlLabel
                  control={<Checkbox name="gdprConsent" checked={values.gdprConsent} onChange={handleChange} />}
                  label={<strong>{t('gdprConsent')} *</strong>}
                />
                {touched.gdprConsent && errors.gdprConsent && (
                  <FormHelperText error>{t(errors.gdprConsent)}</FormHelperText>
                )}
              </Grid>

              <Grid item xs={12} aria-live="polite">
                {submitCount > 0 && !isValid && <Alert severity="error">{t('invalidForm')}</Alert>}
                {addressProblem && <Alert severity="error">{t(ADDRESS_MESSAGES[addressProblem])}</Alert>}
                {createError && <ApolloErrorAlert error={createError} />}
                {duplicate && <VendorDuplicateAlert duplicate={duplicate} />}
              </Grid>

              <Grid item xs={12} display="flex" flexWrap="wrap" gap={2}>
                <LoadingButton type="submit" variant="contained" loading={isSubmitting || isCreated}>
                  {t('submit')}
                </LoadingButton>
                <Button variant="outlined" href="/contract/defineVendor">
                  {t('backToSearch')}
                </Button>
              </Grid>
            </Grid>
          </Form>
        )}
      </Formik>
    </Paper>
  );
};

export default VendorCreate;
