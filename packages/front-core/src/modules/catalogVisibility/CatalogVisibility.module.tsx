import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useCatalogHomeVisibilityQuery } from '@gql';
import { Alert, AlertTitle, Box } from '@mui/material';
import { formatDateFr } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';

export interface CatalogVisibilityProps {
  catalogId: number;
}

const DAY_FORMAT = 'EEEE d MMMM yyyy';
const DAY_TIME_FORMAT = `${DAY_FORMAT} 'à' HH:mm`;

/** Indique aux gestionnaires si le catalogue est visible à l'accueil du groupe, et sinon pourquoi */
const CatalogVisibility = ({ catalogId }: CatalogVisibilityProps) => {
  const { t } = useCamapTranslation({ t: 'catalog-visibility' });
  const { data, error } = useCatalogHomeVisibilityQuery({ variables: { catalogId } });

  if (error) return <ApolloErrorAlert error={error} />;
  if (!data) return null;

  const { visible, hiddenReasons, startDate, endDate, nextOrdersOpening } = data.catalogHomeVisibility;
  if (visible) {
    return (
      <Alert severity="success" variant="standard">
        {t('visible')}
      </Alert>
    );
  }

  const dates = {
    startDate: formatDateFr(new Date(startDate), DAY_FORMAT),
    endDate: formatDateFr(new Date(endDate), DAY_FORMAT),
    nextOrdersOpening: nextOrdersOpening ? formatDateFr(new Date(nextOrdersOpening), DAY_TIME_FORMAT) : '',
  };

  return (
    <Alert severity="warning" variant="standard">
      <AlertTitle>{t('hidden')}</AlertTitle>
      <Box component="ul" m={0} pl={2.5}>
        {hiddenReasons.map((reason) => (
          <li key={reason}>{t(`reason_${reason}`, dates)}</li>
        ))}
      </Box>
    </Alert>
  );
};

export default CatalogVisibility;
