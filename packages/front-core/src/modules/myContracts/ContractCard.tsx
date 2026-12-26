import CamapIcon, { CamapIconId } from '@components/utils/CamapIcon';
import Block from '@components/utils/Block/Block';
import { MyContractsQuery } from '@gql';
import { Box, Button, Stack, Typography } from '@mui/material';
import { formatUserName } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import SubscriptionContractButton from '../subscriptionContractButton/SubscriptionContractButton.module';
import Balance from './Balance';

export type MyContract = MyContractsQuery['myContracts']['contracts'][number];

interface Props {
  contract: MyContract;
}

const ContractCard = ({ contract }: Props) => {
  const { t } = useCamapTranslation({ t: 'my-contracts' });
  const { id, catalogId, catalogName, vendorName, isConstantOrders, user, user2, isHolder, balance } = contract;

  return (
    <Block
      title={`${catalogName} - ${vendorName}`}
      icon={<CamapIcon id={isConstantOrders ? CamapIconId.constOrders : CamapIconId.varOrders} />}
    >
      {user2 && (
        <Typography gutterBottom>
          {t('alternated', { name: formatUserName(user), name2: formatUserName(user2) })}
        </Typography>
      )}
      <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center" justifyContent="space-between">
        <Box>
          {t('balance')} : <Balance amount={balance} variant="h5" />
        </Box>
        {isHolder ? (
          <Button variant="outlined" href={`/subscriptions/contract/${catalogId}`}>
            {t('details')}
          </Button>
        ) : (
          // la page de détail n'affiche que les souscriptions dont le membre est titulaire
          <Stack direction="row" flexWrap="wrap" gap={1}>
            <Button variant="outlined" href={`/history/subscriptionOrders/${id}`}>
              {t('orders')}
            </Button>
            <Button variant="outlined" href={`/history/subscriptionPayments/${id}`}>
              {t('payments')}
            </Button>
            {contract.contractPdfEnabled && <SubscriptionContractButton subscriptionId={id} />}
          </Stack>
        )}
      </Stack>
    </Block>
  );
};

export default ContractCard;
