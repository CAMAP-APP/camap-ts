import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useGetVendorProfessionsQuery, useUpdateVendorMutation, useVendorQuery, Vendor } from '@gql';
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  Grid,
  Link,
  Paper,
  Typography
} from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { Form, Formik } from 'formik';
import ImageUploader, { ImageUploaderContext } from '../imageUploader/ImageUploader';
import React, { useState } from 'react';
import * as yup from 'yup';
import {
  professionRequiredSchema,
  toVendorFormValues,
  toVendorInput,
  vendorBaseSchema,
  VendorFormValues,
} from './vendorForm.schema';
import VendorFormFields from './VendorFormFields';

interface VendorFormProps {
  vendorId: Vendor["id"];
  onSuccess?: () => void;
  /** Producteur désactivé : fiche consultable mais plus modifiable */
  readOnly?: boolean;
  /** Seuls le producteur et les administrateurs de CAMAP peuvent changer l'email */
  isEmailLocked?: boolean;
  professionRequired?: boolean;
}

const validationSchema = yup.object(vendorBaseSchema);
const professionRequiredValidationSchema = validationSchema.shape(professionRequiredSchema);

const VendorForm: React.FC<VendorFormProps> = ({
  vendorId,
  onSuccess,
  readOnly = false,
  isEmailLocked = false,
  professionRequired = false,
}) => {
  const { tVendorDash } = useCamapTranslation({ tVendorDash: 'vendorDashboard' });

  // l'erreur est affichée depuis updateError, onError évite un rejet non traité
  const [updateVendor, { data: updated, loading: updateLoading, error: updateError }] = useUpdateVendorMutation({
    onError: () => undefined,
  });
  const { data: professionsData, loading: professionsLoading, error: professionsError } = useGetVendorProfessionsQuery();
  const { data: vendorData, loading: vendorLoading, error: vendorError } = useVendorQuery({
    variables: { id: vendorId },
    skip: !vendorId,
  });

  const vendor = vendorData?.vendor;

  const initialValues = toVendorFormValues(vendor);

  const onSubmit = async (values: VendorFormValues) => {
    if (readOnly) return;
    const { data } = await updateVendor({ variables: { vendorId, ...toVendorInput(values) } });
    if (data) onSuccess?.();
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
        validationSchema={professionRequired ? professionRequiredValidationSchema : validationSchema}
        onSubmit={onSubmit}
        enableReinitialize
      >
        {({ isSubmitting, dirty, resetForm }) => (
          <Form>
            <Box component="fieldset" disabled={readOnly} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
            <Grid container spacing={2}>
              <VendorFormFields
                professions={professions}
                professionRequired={professionRequired}
                currentCountry={vendor.country}
                isEmailLocked={isEmailLocked}
                readOnly={readOnly}
              />

              {/* RGPD disclaimer */}
              <Grid item xs={12}>
                <Alert severity="info" sx={{ mt: 2, fontSize: '0.85em' }}>
                  {tVendorDash('gdprVendorDisclaimer')}{' '}
                  <Link href="https://wiki.amap44.org/fr/LEGAL/RGPD" target="_blank" rel="noopener noreferrer">
                    {tVendorDash('gdprVendorDisclaimerLink')}
                  </Link>.
                </Alert>
              </Grid>

              <Grid item xs={12} aria-live="polite">
                {updateError && <ApolloErrorAlert error={updateError} />}
                {updated && !dirty && <Alert severity="success">{tVendorDash('vendorSaved')}</Alert>}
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
