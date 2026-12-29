import { Alert, Box, Button, Stack } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import VendorForm from '../vendorDashboard/VendorForm';

export interface VendorEditProps {
  vendorId: number;
  canEditEmail: boolean;
  /** Seulement pour un producteur désactivé */
  disabledReason?: string | null;
}

/** Modification d'une fiche producteur par un groupe qui travaille avec lui */
const VendorEdit = ({ vendorId, canEditEmail, disabledReason }: VendorEditProps) => {
  const { t } = useCamapTranslation({ t: 'vendor-edit' });
  return (
    <Box maxWidth={1000} mx="auto" mb={4}>
      <Stack spacing={1} mb={2}>
        {disabledReason && <Alert severity="error">{t('disabled', { reason: disabledReason })}</Alert>}
        <Alert severity="warning">{t('shared')}</Alert>
        <Alert severity="info">{t('claim')}</Alert>
        {!canEditEmail && <Alert severity="info">{t('emailLocked')}</Alert>}
      </Stack>
      <VendorForm vendorId={vendorId} isEmailLocked={!canEditEmail} professionRequired />
      <Button variant="outlined" href="/contractAdmin" sx={{ mt: 2 }}>
        {t('back')}
      </Button>
    </Box>
  );
};

export default VendorEdit;
