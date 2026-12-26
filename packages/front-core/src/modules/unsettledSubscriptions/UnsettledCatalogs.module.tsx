import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useUnsettledCatalogsQuery } from '@gql';
import { Alert, Box, Button, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { formatCurrency } from 'camap-common';
import React from 'react';
import UnsettledCatalogAccordion from './UnsettledCatalogAccordion';

export interface UnsettledCatalogsProps {
  groupId: number;
}

/** Catalogues terminés du groupe ayant des soldes négatifs, parmi ceux que l'utilisateur gère */
const UnsettledCatalogs = ({ groupId }: UnsettledCatalogsProps) => {
  const { t } = useCamapTranslation({ t: 'unsettled-subscriptions' });
  const { data, error } = useUnsettledCatalogsQuery({ variables: { groupId }, fetchPolicy: 'network-only' });

  if (error) return <ApolloErrorAlert error={error} />;
  if (!data) return <CircularProgressBox />;

  const catalogs = data.unsettledCatalogs;
  const amountDue = catalogs.reduce((total, { balance }) => total - balance, 0);
  return (
    <Box mb={4}>
      <Typography variant="h2" component="h1" gutterBottom>
        {t('title')}
      </Typography>
      <Alert severity="info" variant="standard" sx={{ mb: 2 }}>
        {t('help')}
      </Alert>
      {catalogs.length === 0 ? (
        <Typography>{t('noCatalog')}</Typography>
      ) : (
        <>
          <Typography fontWeight="bold" gutterBottom>
            {t('total', { amount: formatCurrency(amountDue) })}
          </Typography>
          {catalogs.map((catalog) => (
            <UnsettledCatalogAccordion key={catalog.id} catalog={catalog} />
          ))}
        </>
      )}
      <Box mt={3}>
        <Button variant="outlined" href="/contractAdmin">
          {t('back')}
        </Button>
      </Box>
    </Box>
  );
};

export default UnsettledCatalogs;
