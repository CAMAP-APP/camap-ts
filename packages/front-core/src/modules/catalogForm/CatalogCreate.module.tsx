import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useCreateCatalogMutation, useNewCatalogFormQuery } from '@gql';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import { getNewCatalogUrl } from '../vendorSearch/vendorSearch.utils';
import { CatalogFormValues, getCatalogUrl, parseCatalogType, toCatalogInput } from './catalogForm.utils';
import CatalogFormLayout from './CatalogFormLayout';

export interface CatalogCreateProps {
  groupId: number;
  vendorId: number;
  /** 0 : contrat classique, 1 : contrat variable (valeurs de l'URL de camap-hx) */
  type: number;
}

/** Création d'un catalogue */
const CatalogCreate = ({ groupId, vendorId, type }: CatalogCreateProps) => {
  const { t } = useCamapTranslation({ t: 'catalog-form' });
  const catalogType = parseCatalogType(type);
  const { data, error } = useNewCatalogFormQuery({
    variables: { groupId, vendorId, type: catalogType },
    fetchPolicy: 'no-cache',
  });
  // l'erreur est affichée depuis createError, onError évite un rejet non traité
  const [createCatalog, { data: createData, error: createError, reset }] = useCreateCatalogMutation({
    onError: () => undefined,
  });

  if (error) return <ApolloErrorAlert error={error} />;
  if (!data) return <CircularProgressBox />;

  const onSubmit = async (values: CatalogFormValues): Promise<void> => {
    reset();
    const input = toCatalogInput(values);
    if (!input) return;
    const result = await createCatalog({
      variables: {
        groupId,
        input: { ...input, vendorId, type: catalogType, distributorNum: values.distributorNum || 0 },
      },
    });
    const catalogId = result.data?.createCatalog;
    if (catalogId) window.location.assign(getCatalogUrl(catalogId));
  };

  return (
    <CatalogFormLayout
      title={t(`createTitle_${catalogType}`)}
      catalog={data.newCatalogForm}
      onSubmit={onSubmit}
      submitLabel={t('create')}
      isLeaving={!!createData}
      backLabel={t('backToType')}
      backUrl={getNewCatalogUrl(vendorId)}
      renderResult={() => createError && <ApolloErrorAlert error={createError} />}
    />
  );
};

export default CatalogCreate;
