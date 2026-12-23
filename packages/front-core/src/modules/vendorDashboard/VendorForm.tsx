import CircularProgressBox from '@components/utils/CircularProgressBox';
import { useGetVendorProfessionsQuery, useUpdateVendorMutation, useVendorQuery, Vendor } from '@gql';
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  FormControl,
  Grid,
  Link,
  Paper,
  TextField,
  Typography
} from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { Field, Form, Formik } from 'formik';
import ImageUploader, { ImageUploaderContext } from 'modules/imageUploader/ImageUploader';
import React, { useState } from 'react';
import * as yup from 'yup';
import { vendorBaseSchema } from './vendorForm.schema';
import { VendorAddressFields, VendorCompanyFields, VendorIdentityFields, VendorLinkFields } from './VendorFormFields';

interface VendorFormProps {
  vendorId: Vendor["id"];
  onSuccess?: () => void;
  /** Producteur désactivé : fiche consultable mais plus modifiable */
  readOnly?: boolean;
}

interface VendorFormData {
  name: string;
  email: string;
  showEmail: boolean;
  city: string;
  address1?: string;
  address2?: string;
  zipCode: string;
  phone?: string;
  showPhone: boolean;
  linkText?: string;
  desc?: string;
  linkUrl?: string;
  country?: string;
  longDesc?: string;
  companyNumber: string;
  profession?: number | null;
  production2?: number | null;
  production3?: number | null;
  peopleName?: string;
  lat?: number | null,
  lng?: number | null
}

const validationSchema = yup.object({
  ...vendorBaseSchema,
  linkUrl: yup.string().url('invalidUrl'),
  longDesc: yup.string(),
  lat: yup.number().nullable(),
  lng: yup.number().nullable(),
});

const VendorForm: React.FC<VendorFormProps> = ({ vendorId, onSuccess, readOnly = false }) => {
  const { tVendorDash } = useCamapTranslation({ tVendorDash: 'vendorDashboard' });

  const [updateVendor, { loading: updateLoading, error: updateError }] = useUpdateVendorMutation();
  const { data: professionsData, loading: professionsLoading, error: professionsError } = useGetVendorProfessionsQuery();
  const { data: vendorData, loading: vendorLoading, error: vendorError } = useVendorQuery({
    variables: { id: vendorId },
    skip: !vendorId,
  });

  const vendor = vendorData?.vendor;

  const initialValues: VendorFormData = {
    name: vendor?.name || '',
    email: vendor?.email || '',
    showEmail: vendor?.showEmail ?? true,
    city: vendor?.city || '',
    address1: vendor?.address1 || '',
    address2: vendor?.address2 || '',
    zipCode: vendor?.zipCode || '',
    phone: vendor?.phone || '',
    showPhone: vendor?.showPhone ?? true,
    linkText: vendor?.linkText || '',
    desc: vendor?.desc || '',
    linkUrl: vendor?.linkUrl || '',
    country: vendor?.country || 'FR',
    longDesc: vendor?.longDesc || '',
    companyNumber: vendor?.companyNumber || '',
    profession: vendor?.profession ?? null,
    production2: vendor?.production2 ?? null,
    production3: vendor?.production3 ?? null,
    peopleName: vendor?.peopleName || '',
    lat: vendor?.lat || null,
    lng: vendor?.lng || null,
  };

  const onSubmit = async (values: VendorFormData) => {
    if (readOnly) return;
    try {
      await updateVendor({
        variables: {
          vendorId,
          ...values,
        },
      });
      onSuccess?.();
    } catch (error) {
      console.error('Error updating vendor:', error);
    }
  };

  const professions = professionsData?.getVendorProfessions || [];

  const [imageUploadOpen, setImageUploadOpen] = useState(false);

  // Handle loading states
  if (vendorLoading || professionsLoading) {
    return (
      <Paper>
        <CircularProgressBox />
      </Paper>
    );
  }

  // Handle error states
  const error = vendorError || professionsError;
  if (error) {
    console.error(error);
    return (
      <Paper>
        <Alert severity="error">
          {tVendorDash('errorLoadingVendor')}: {error.message}
        </Alert>
      </Paper>
    );
  }

  if (!vendor) {
    return (
      <Paper>
        <Alert severity="warning">
          {tVendorDash('vendorNotFound')}
        </Alert>
      </Paper>
    );
  }

  return (
    <Paper sx={{ maxWidth: 1000, p: 2 }}>
      <Typography variant="h5" gutterBottom>
        {tVendorDash('editVendorProfile')}
      </Typography>

      {updateError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {updateError.message}
        </Alert>
      )}

      <Box sx={{ mt: 2, mb: 2, display: 'flex', width: 'max-content', gap: '1px', flexDirection: 'column' }}>
        <Avatar
          variant="rounded"
          src={vendor?.image ?? ''}
          sx={{ width: 150, height: 150 }}
        />
        {!readOnly && <Button size='small' variant="contained" onClick={() => setImageUploadOpen(true)}>{tVendorDash("uploadMedia")}</Button>}
        <ImageUploader
          open={imageUploadOpen}
          onClose={() => setImageUploadOpen(false)}
          context={ImageUploaderContext.VENDOR}
          entityId={vendorId}
          width={300}
          height={300}
          onSuccess={() => { }}
        />
      </Box>

      <Formik
        initialValues={initialValues}
        validationSchema={validationSchema}
        onSubmit={onSubmit}
        enableReinitialize
      >
        {({ values, errors, touched, setFieldValue, isSubmitting, dirty, resetForm }) => (
          <Form>
            <Box component="fieldset" disabled={readOnly} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
            <Grid container spacing={2}>
              <VendorIdentityFields />
              <VendorAddressFields currentCountry={vendor.country} readOnly={readOnly} />

              {/* Map */}
              <Grid item xs={12}>
                <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
                  {tVendorDash('mapPoint')}
                </Typography>
              </Grid>

              <Grid item xs={6}>
                <Field name="lat">
                  {({ field, meta }: any) => (
                    <FormControl fullWidth disabled={readOnly} error={meta.touched && !!meta.error}>
                      <TextField
                        {...field}
                        label={tVendorDash('lat')}
                        fullWidth
                        error={meta.touched && !!meta.error}
                        helperText={meta.touched && meta.error ? meta.error : ''}
                      />
                    </FormControl>
                  )}
                </Field>
              </Grid>

              <Grid item xs={6}>
                <Field name="lng">
                  {({ field, meta }: any) => (
                    <FormControl fullWidth disabled={readOnly} error={meta.touched && !!meta.error}>
                      <TextField
                        {...field}
                        label={tVendorDash('lng')}
                        fullWidth
                        error={meta.touched && !!meta.error}
                        helperText={meta.touched && meta.error ? meta.error : ''}
                      />
                    </FormControl>
                  )}
                </Field>
              </Grid>

              <VendorCompanyFields professions={professions} readOnly={readOnly} />

              {/* Description */}
              <Grid item xs={12}>
                <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
                  {tVendorDash('description')}
                </Typography>
              </Grid>

              {/* <Grid item xs={12}>
            <Field name="desc">
              {({ field, meta }: any) => (
                <TextField
                  {...field}
                  label={tVendorDash('shortDescription')}
                  multiline
                  rows={3}
                  fullWidth
                  error={meta.touched && !!meta.error}
                  helperText={meta.touched && meta.error ? meta.error : `${(field.value as string)?.length || 0}/1000`}
                />
              )}
            </Field>
          </Grid> */}

              <Grid item xs={12}>
                <Field name="longDesc">
                  {({ field, meta }: any) => (
                    <TextField
                      {...field}
                      label={tVendorDash('longDescription')}
                      multiline
                      rows={5}
                      fullWidth
                      error={meta.touched && !!meta.error}
                      helperText={meta.touched && meta.error ? meta.error : ''}
                    />
                  )}
                </Field>
              </Grid>

              <VendorLinkFields />

              {/* RGPD disclaimer */}
              <Grid item xs={12}>
                <Alert severity="info" sx={{ mt: 2, fontSize: '0.85em' }}>
                  {tVendorDash('gdprVendorDisclaimer')}{' '}
                  <Link href="https://wiki.amap44.org/fr/LEGAL/RGPD" target="_blank" rel="noopener noreferrer">
                    {tVendorDash('gdprVendorDisclaimerLink')}
                  </Link>.
                </Alert>
              </Grid>

              {/* Submit Button */}
              {!readOnly && <Grid item xs={12}>
                <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={updateLoading || isSubmitting || !dirty}
                  >
                    {updateLoading || isSubmitting ? <CircularProgress size={20} /> : tVendorDash('saveChanges')}
                  </Button>
                  <Button
                    variant="outlined"
                    onClick={() => resetForm()}
                    disabled={!dirty}
                  >
                    {tVendorDash('reset')}
                  </Button>
                </Box>
              </Grid>}
            </Grid>
            </Box>
          </Form>
        )}
      </Formik>
    </Paper>
  );
};

export default VendorForm;
