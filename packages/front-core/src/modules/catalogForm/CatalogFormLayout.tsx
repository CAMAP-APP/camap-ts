import { CatalogFormFieldsFragment, CatalogType } from '@gql';
import { LoadingButton } from '@mui/lab';
import { Alert, Box, Button, Grid, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { Form, Formik } from 'formik';
import React from 'react';
import { getCatalogFormSchema } from './catalogForm.schema';
import { CatalogFormValues, toFormValues } from './catalogForm.utils';
import {
  CatalogCommitmentFields,
  CatalogDatesFields,
  CatalogDescriptionField,
  CatalogIdentityFields,
  CatalogOptionsFields,
  CatalogOrdersFields,
  CatalogPaymentsField,
  CatalogVolunteersField,
} from './CatalogFormFields';

interface Props {
  title: string;
  catalog: CatalogFormFieldsFragment;
  onSubmit: (values: CatalogFormValues) => Promise<void>;
  submitLabel: string;
  /** Garde le bouton en attente après l'envoi, pendant le changement de page */
  isLeaving?: boolean;
  backLabel: string;
  backUrl: string;
  /** Résultat de l'enregistrement, affiché au-dessus des boutons */
  renderResult: (isDirty: boolean) => React.ReactNode;
}

/** Formulaire commun à la création et à la modification d'un catalogue */
const CatalogFormLayout = ({
  title,
  catalog,
  onSubmit,
  submitLabel,
  isLeaving = false,
  backLabel,
  backUrl,
  renderResult,
}: Props) => {
  const { t } = useCamapTranslation({ t: 'catalog-form' });
  // après l'enregistrement, le cache Apollo contient les valeurs enregistrées
  const initialValues = React.useMemo(() => toFormValues(catalog), [catalog]);
  const validationSchema = React.useMemo(() => getCatalogFormSchema(catalog), [catalog]);
  const isNew = catalog.id == null;

  return (
    <Box maxWidth={1000} mx="auto" mb={4}>
      <Typography variant="h2" component="h1" gutterBottom>
        {title}
      </Typography>

      <Formik
        initialValues={initialValues}
        validationSchema={validationSchema}
        onSubmit={onSubmit}
        enableReinitialize
      >
        {({ isSubmitting, isValid, submitCount, dirty }) => (
          <Form noValidate>
            <Grid container spacing={2}>
              <CatalogIdentityFields catalog={catalog} />
              <CatalogDatesFields catalog={catalog} />
              <CatalogOrdersFields catalog={catalog} />
              {catalog.type === CatalogType.TYPE_VARORDER && <CatalogCommitmentFields />}
              {isNew && <CatalogVolunteersField />}
              <CatalogDescriptionField catalog={catalog} />
              <CatalogOptionsFields catalog={catalog} />
              <CatalogPaymentsField />

              <Grid item xs={12} aria-live="polite">
                {submitCount > 0 && !isValid && <Alert severity="error">{t('invalidForm')}</Alert>}
                {renderResult(dirty)}
              </Grid>

              <Grid item xs={12} display="flex" flexWrap="wrap" gap={2}>
                <LoadingButton type="submit" variant="contained" loading={isSubmitting || isLeaving}>
                  {submitLabel}
                </LoadingButton>
                <Button variant="outlined" href={backUrl}>
                  {backLabel}
                </Button>
              </Grid>
            </Grid>
          </Form>
        )}
      </Formik>
    </Box>
  );
};

export default CatalogFormLayout;
