import CircularProgressBox from '@components/utils/CircularProgressBox';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { useSubscriptionPaymentsQuery } from '@gql';
import { Alert, Box, Button, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import React from 'react';
import { getOriginPage } from './origin-page';
import PaymentsShare from './PaymentsShare';

export interface SubscriptionPaymentsProps {
  subscriptionId: number;
  /** Jeton des actions de camap-hx, donné seulement au gestionnaire du catalogue : il peut modifier les paiements */
  token?: string;
}

/** Commandes et paiements d'une souscription, par membre s'ils se partagent le paiement */
const SubscriptionPayments = ({ subscriptionId, token }: SubscriptionPaymentsProps) => {
  const { t } = useCamapTranslation({ t: 'subscription-payments' });
  const [originPage] = React.useState(() => getOriginPage(subscriptionId));
  const { data, error } = useSubscriptionPaymentsQuery({ variables: { subscriptionId }, fetchPolicy: 'network-only' });

  if (error) return <ApolloErrorAlert error={error} />;
  if (!data) return <CircularProgressBox />;

  const { catalogId, catalogName, vendorName, isSplit, shares } = data.subscriptionPayments;
  const defaultBackUrl = token ? `/contractAdmin/subscriptions/${catalogId}` : '/history';
  return (
    <Box mb={4}>
      <Typography variant="h3" component="h1" gutterBottom>
        {t('title', { catalog: catalogName, vendor: vendorName })}
      </Typography>
      {isSplit && (
        <Alert severity="info" variant="standard" sx={{ mb: 2 }}>
          {t('splitHelp')}
        </Alert>
      )}
      {shares.map((share) => (
        <PaymentsShare key={share.userId} subscriptionId={subscriptionId} share={share} token={token} />
      ))}
      <Button variant="outlined" href={originPage ?? defaultBackUrl}>
        {t('back')}
      </Button>
    </Box>
  );
};

export default SubscriptionPayments;
