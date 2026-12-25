import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useCreateVendorMutation, useGetVendorProfessionsQuery } from '@gql';
import { LoadingButton } from '@mui/lab';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  FormHelperText,
  Grid,
  Link,
  Typography,
} from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { Form, Formik } from 'formik';
import React from 'react';
import * as yup from 'yup';
import mapboxApi from '../../utils/mapbox-geocoding';
import { vendorBaseSchema } from '../vendorDashboard/vendorForm.schema';
import {
  VendorAddressFields,
  VendorCompanyFields,
  VendorIdentityFields,
  VendorLinkFields,
  VendorTextField,
} from '../vendorDashboard/VendorFormFields';
import { getNewCatalogUrl, VENDOR_NAME_PARAM } from '../vendorSearch/vendorSearch.utils';
import { formatPostalAddress } from './vendorCreate.utils';
import VendorDuplicateAlert from './VendorDuplicateAlert';

export interface VendorCreateProps {
  groupId: number;
}

const DESCRIPTION_MAX_LENGTH = 1000;

const EMPTY_VALUES = {
  name: '',
  peopleName: '',
  email: '',
  showEmail: true,
  phone: '',
  showPhone: true,
  address1: '',
  address2: '',
  zipCode: '',
  city: '',
  country: 'FR',
  companyNumber: '',
  profession: null as number | null,
  production2: null as number | null,
  production3: null as number | null,
  desc: '',
  linkText: '',
  linkUrl: '',
  gdprConsent: false,
};

type VendorCreateValues = typeof EMPTY_VALUES;

const validationSchema = yup.object({
  ...vendorBaseSchema,
  profession: yup.number().nullable().required('professionRequired'),
  linkUrl: yup.string(),
  gdprConsent: yup.boolean().oneOf([true], 'gdprConsentRequired'),
});

/** Le nom cherché à l'étape précédente est repris dans la fiche. */
const getInitialValues = (): VendorCreateValues => ({
  ...EMPTY_VALUES,
  name: new URLSearchParams(window.location.search).get(VENDOR_NAME_PARAM) ?? '',
});

const VendorCreate = ({ groupId }: VendorCreateProps) => {
  const { t } = useCamapTranslation({ t: 'vendor-create', tVendorDash: 'vendorDashboard' });
  const [initialValues] = React.useState(getInitialValues);
  const [addressError, setAddressError] = React.useState<string | null>(null);
  const {
    data: professionsData,
    loading: professionsLoading,
    error: professionsError,
  } = useGetVendorProfessionsQuery();
  // l'erreur est affichée depuis createError, onError évite un rejet non traité
  const [createVendor, { data, error: createError, reset }] = useCreateVendorMutation({
    onError: () => undefined,
  });

  const geocode = async (values: VendorCreateValues): Promise<{ lat: number; lng: number } | null> => {
    try {
      const coordinates = await mapboxApi().geocodeAddress(formatPostalAddress(values));
      if (!coordinates) setAddressError('addressNotFound');
      return coordinates;
    } catch (error) {
      console.error('Vendor address geocoding failed', error);
      setAddressError('geocodingFailed');
      return null;
    }
  };

  const onSubmit = async (values: VendorCreateValues): Promise<void> => {
    setAddressError(null);
    reset();

    const { gdprConsent, profession, ...input } = values;
    if (profession === null) return;
    const coordinates = await geocode(values);
    if (!coordinates) return;

    const result = await createVendor({
      variables: { groupId, input: { ...input, profession, ...coordinates } },
    });
    const vendorId = result.data?.createVendor.vendorId;
    if (vendorId) window.location.assign(getNewCatalogUrl(vendorId));
  };

  if (professionsLoading) return <CircularProgressBox />;
  if (professionsError) return <ApolloErrorAlert error={professionsError} />;

  const duplicate = data?.createVendor.duplicate;
  const isCreated = !!data?.createVendor.vendorId;

  return (
    <Box maxWidth={1000} mx="auto" mb={4}>
      <Typography variant="h2" gutterBottom>
        {t('title')}
      </Typography>

      <Formik initialValues={initialValues} validationSchema={validationSchema} onSubmit={onSubmit}>
        {({ values, errors, touched, isSubmitting, isValid, submitCount, handleChange }) => (
          <Form noValidate>
            <Grid container spacing={2}>
              <VendorIdentityFields />
              <VendorAddressFields />
              <VendorCompanyFields professions={professionsData?.getVendorProfessions ?? []} professionRequired />
              <Grid item xs={12}>
                <VendorTextField
                  name="desc"
                  label={t('shortDescription')}
                  helperText={`${values.desc.length}/${DESCRIPTION_MAX_LENGTH}`}
                  multiline
                  rows={4}
                />
              </Grid>
              <VendorLinkFields />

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
                {addressError && <Alert severity="error">{t(addressError)}</Alert>}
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
    </Box>
  );
};

export default VendorCreate;
