import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import CsaCatalogSubscription from '../csaCatalog/CsaCatalogSubscription.module';
import { MyContract } from './ContractCard';

interface Props {
  contract: MyContract;
  userId: number;
  onClose: () => void;
}

const ContractDetailsDialog = ({ contract, userId, onClose }: Props) => {
  const { t } = useCamapTranslation({ t: 'my-contracts' });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>
        {contract.catalogName} - {contract.vendorName}
      </DialogTitle>
      <DialogContent dividers>
        <CsaCatalogSubscription catalogId={contract.catalogId} userId={userId} subscriptionId={contract.id} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('close')}</Button>
      </DialogActions>
    </Dialog>
  );
};

export default ContractDetailsDialog;
