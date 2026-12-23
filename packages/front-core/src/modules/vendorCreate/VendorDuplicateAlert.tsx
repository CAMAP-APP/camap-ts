import { CreateVendorMutation } from '@gql';
import { Alert, AlertTitle, Box, Button } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import { getNewCatalogUrl, getVendorUrl } from '../vendorSearch/vendorSearch.utils';

interface Props {
  duplicate: NonNullable<CreateVendorMutation['createVendor']['duplicate']>;
}

/** Une fiche existe déjà avec le même email ou le même SIRET : propose de l'utiliser */
const VendorDuplicateAlert = ({ duplicate: { field, vendor } }: Props) => {
  const { t, tVendorDash } = useCamapTranslation({
    t: 'vendor-create',
    tVendorDash: 'vendorDashboard',
  });

  return (
    <Alert severity="warning" variant="standard">
      <AlertTitle>{t('duplicateTitle')}</AlertTitle>
      {t(`duplicate_${field}`)}{' '}
      <strong>
        {vendor.name} ({vendor.zipCode} {vendor.city})
      </strong>
      {vendor.disabled != null && (
        <Box mt={1}>{t('duplicateDisabled', { reason: tVendorDash(`disabledReason_${vendor.disabled}`) })}</Box>
      )}
      <Box mt={2} display="flex" flexWrap="wrap" gap={1}>
        {vendor.disabled == null && (
          <Button variant="contained" size="small" href={getNewCatalogUrl(vendor.id)}>
            {t('useExistingVendor')}
          </Button>
        )}
        {/* nouvel onglet : la saisie en cours n'est pas perdue */}
        <Button variant="outlined" size="small" href={getVendorUrl(vendor.id)} target="_blank">
          {t('viewVendor')}
        </Button>
      </Box>
    </Alert>
  );
};

export default VendorDuplicateAlert;
