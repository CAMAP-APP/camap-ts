import { Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { formatCurrency } from 'camap-common';
import React from 'react';
import Balance from './Balance';
import { MyContract } from './ContractCard';

/** Solde d'un contrat ; sans couleur si ses comptes sont clos : plus rien n'est attendu du membre */
const ContractBalance = ({ contract: { balance, paymentsClosed } }: { contract: MyContract }) => {
  const { t } = useCamapTranslation({ t: 'my-contracts' });
  if (!paymentsClosed) return <Balance amount={balance} />;
  return (
    <>
      <Typography component="span" color="text.secondary" whiteSpace="nowrap">
        {formatCurrency(balance)}
      </Typography>
      <Typography variant="caption" component="div" color="text.secondary">
        {t('paymentsClosed')}
      </Typography>
    </>
  );
};

export default ContractBalance;
