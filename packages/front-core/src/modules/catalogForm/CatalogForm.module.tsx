import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { CatalogType, useCatalogFormQuery, useUpdateCatalogMutation } from '@gql';
import { LoadingButton } from '@mui/lab';
import { Alert, AlertTitle, Box, Button, Grid, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { Form, Formik } from 'formik';
import React from 'react';
import { getCatalogFormSchema } from './catalogForm.schema';
import { CatalogFormValues, toFormValues, toUpdateInput } from './catalogForm.utils';
import {
  CatalogCommitmentFields,
  CatalogDatesFields,
  CatalogDescriptionField,
  CatalogIdentityFields,
  CatalogOptionsFields,
  CatalogOrdersFields,
} from './CatalogFormFields';

export interface CatalogFormProps {
  catalogId: number;
}

/** Modification d'un catalogue */
const CatalogForm = ({ catalogId }: CatalogFormProps) => {
  const { t } = useCamapTranslation({ t: 'catalog-form' });
  const { data, error } = useCatalogFormQuery({ variables: { catalogId }, fetchPolicy: 'cache-and-network' });
  // l'erreur est affichée depuis updateError, onError évite un rejet non traité
  const [updateCatalog, { data: updateData, error: updateError, reset }] = useUpdateCatalogMutation({
    onError: () => undefined,
  });

  const catalog = data?.catalogForm;
  // après l'enregistrement, le cache Apollo contient les valeurs enregistrées
  const initialValues = React.useMemo(() => catalog && toFormValues(catalog), [catalog]);
  const validationSchema = React.useMemo(() => catalog && getCatalogFormSchema(catalog), [catalog]);

  if (error) return <ApolloErrorAlert error={error} />;
  if (!catalog || !initialValues) return <CircularProgressBox />;

  const onSubmit = async (values: CatalogFormValues): Promise<void> => {
    reset();
    const input = toUpdateInput(values);
    if (input) await updateCatalog({ variables: { catalogId, input } });
  };

  const notices = updateData?.updateCatalog.notices;

  return (
    <Box maxWidth={1000} mx="auto" mb={4}>
      <Typography variant="h2" component="h1" gutterBottom>
        {t('title', { name: catalog.name })}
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
              <CatalogDescriptionField catalog={catalog} />
              <CatalogOptionsFields catalog={catalog} />
              <CatalogOrdersFields catalog={catalog} />
              {catalog.type === CatalogType.TYPE_VARORDER && <CatalogCommitmentFields />}

              <Grid item xs={12} aria-live="polite">
                {submitCount > 0 && !isValid && <Alert severity="error">{t('invalidForm')}</Alert>}
                {updateError && <ApolloErrorAlert error={updateError} />}
                {notices && !dirty && (
                  <Alert severity="success" variant="standard">
                    <AlertTitle>{t('saved')}</AlertTitle>
                    {notices.map((notice) => (
                      <Typography key={notice} variant="body2">
                        {t(`notice_${notice}`)}
                      </Typography>
                    ))}
                  </Alert>
                )}
              </Grid>

              <Grid item xs={12} display="flex" flexWrap="wrap" gap={2}>
                <LoadingButton type="submit" variant="contained" loading={isSubmitting}>
                  {t('submit')}
                </LoadingButton>
                <Button variant="outlined" href={`/contractAdmin/view/${catalogId}`}>
                  {t('back')}
                </Button>
              </Grid>
            </Grid>
          </Form>
        )}
      </Formik>
    </Box>
  );
};

export default CatalogForm;
