import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useCatalogFormQuery, useUpdateCatalogMutation } from '@gql';
import { Alert, AlertTitle, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import { CatalogFormValues, getCatalogUrl, toCatalogInput } from './catalogForm.utils';
import CatalogFormLayout from './CatalogFormLayout';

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

  if (error) return <ApolloErrorAlert error={error} />;
  if (!data) return <CircularProgressBox />;

  const onSubmit = async (values: CatalogFormValues): Promise<void> => {
    reset();
    const input = toCatalogInput(values);
    if (input) await updateCatalog({ variables: { catalogId, input } });
  };

  const notices = updateData?.updateCatalog.notices;

  return (
    <CatalogFormLayout
      title={t('title', { name: data.catalogForm.name })}
      catalog={data.catalogForm}
      onSubmit={onSubmit}
      submitLabel={t('submit')}
      backLabel={t('back')}
      backUrl={getCatalogUrl(catalogId)}
      renderResult={(isDirty) => (
        <>
          {updateError && <ApolloErrorAlert error={updateError} />}
          {notices && !isDirty && (
            <Alert severity="success" variant="standard">
              <AlertTitle>{t('saved')}</AlertTitle>
              {notices.map((notice) => (
                <Typography key={notice} variant="body2">
                  {t(`notice_${notice}`)}
                </Typography>
              ))}
            </Alert>
          )}
        </>
      )}
    />
  );
};

export default CatalogForm;
