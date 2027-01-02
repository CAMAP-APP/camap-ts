import Block from '@components/utils/Block/Block';
import { CamapIconId } from '@components/utils/CamapIcon';
import { Alert, Box, Button } from '@mui/material';
import React, { useEffect } from 'react';
import { useCamapTranslation } from '../../utils/hooks/use-camap-translation';
import { CsaCatalogContext } from './CsaCatalog.context';
import CsaCatalogAbsences from './containers/CsaCatalogAbsences';
import CsaCatalogOrdersMobile from './containers/CsaCatalogOrdersMobile';
import CsaCatalogPresentation from './containers/CsaCatalogPresentation';
import CsaCatalogSubscription from './containers/CsaCatalogSubscription';
import MediumActionIcon from './containers/MediumActionIcon';
import {
  useRestSubscriptionPost,
  useRestUpdateSubscriptionOrdersPost,
} from './requests';
import CircularProgressBox from '@components/utils/CircularProgressBox';

interface CsaCatalogRouterProps {
  userId: number;
}

const CsaCatalogRouter = ({ userId }: CsaCatalogRouterProps) => {
  const { t, tBatch } = useCamapTranslation({
    t: 'csa-catalog',
    tBatch: 'batch-order',
  });
  const {
    catalogId,
    subscription,
    catalog,
    updatedOrders,
    distributions,
    absenceDistributionsIds,
    fullAbsenceDistributionsIds,
    setSubscription,
    defaultOrder,
    initialSubscriptionId,
    error: contextError,
    adminMode,
    isConstOrders
  } = React.useContext(CsaCatalogContext);

  console.log(initialSubscriptionId);

  const [step, setStep] = React.useState<'presentation' | 'absences' | 'requiredOrders' | 'review'>(
    !initialSubscriptionId ? 'presentation' : 'review'
  );

  useEffect(() => {
    setStep(!initialSubscriptionId ? 'presentation' : 'review')
  }, [initialSubscriptionId]);

  const [
    createSubscription,
    { data: subscriptionData, error: postSubscriptionError },
  ] = useRestSubscriptionPost();
  const [
    updateSubscriptionOrders,
    { data: updatedSubscriptionData, error: updatedSubscriptionError },
  ] = useRestUpdateSubscriptionOrdersPost();

  React.useEffect(() => {
    if (
      !postSubscriptionError &&
      !updatedSubscriptionError &&
      !contextError
    )
      return;

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [
    updatedSubscriptionError,
    postSubscriptionError,
    contextError,
  ]);

  React.useEffect(() => {
    setSubscription(updatedSubscriptionData);
  }, [updatedSubscriptionData, setSubscription]);

  const gotoAbsences = async () => {
    console.log(catalog?.absentDistribsMaxNb);
    if ((catalog?.absentDistribsMaxNb ?? 0) <= 0) {
      gotoDefaultOrder();
    } else {
      setStep('absences');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const gotoDefaultOrder = () => {
    if (!isConstOrders && (catalog?.distribMinOrdersTotal ?? 0) === 0 && (catalog?.catalogMinOrdersTotal ?? 0) === 0) {
      finishWizard();
    } else {
      setStep('requiredOrders');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const finishWizard = async () => {
    const subscriptionSucceeded = await createSubscription({
      userId,
      catalogId,
      defaultOrder: Object.keys(defaultOrder).map((productId) => ({
        productId: parseInt(productId, 10),
        quantity: defaultOrder[parseInt(productId, 10)],
      })),
      absentDistribIds: absenceDistributionsIds,
      initialOrders: Object.keys(updatedOrders)
        .filter((distributionId) => !absenceDistributionsIds?.includes(parseInt(distributionId, 10)))
        .map((distributionId) => ({
          id: parseInt(distributionId, 10),
          orders: Object.keys(updatedOrders[parseInt(distributionId, 10)]).map((productId) => ({
            productId: parseInt(productId, 10),
            qty: updatedOrders[parseInt(distributionId, 10)][parseInt(productId, 10)],
          })).filter((order) => order.qty > 0),
      }))
    });

    if (!subscriptionSucceeded) return false;

    window.scrollTo({ top: 0, behavior: 'smooth' });

    setStep('review');
    return true;
  };

  React.useEffect(() => {
    setSubscription(subscriptionData);
  }, [subscriptionData, setSubscription]);

  const onOrderNext = async () => {
    if (step !== 'review' || !subscription || !catalog) return false;
    // const orders: the recurring order is saved by CsaCatalogOrdersMobile itself
    if (isConstOrders) return true;
    if (Object.keys(updatedOrders).length === 0) {
      return true;
    }

    const success = await updateSubscriptionOrders(
      {
        distributions: distributions
          .filter((d) => {
            // in admin mode, this variable is set after the admin has set / unset absences
            // but we still want to update orders, so we ignore this
            if (fullAbsenceDistributionsIds && !adminMode) {
              return !fullAbsenceDistributionsIds.includes(d.id);
            }
            // return only updated orders on all distributions
            return !!updatedOrders[d.id];
          })
          .map((d) => ({
            // transform in expected API format
            id: d.id,
            orders: Object.keys(updatedOrders[d.id]).map((p) => ({
              productId: parseInt(p, 10),
              qty: updatedOrders[d.id][parseInt(p, 10)],
            })),
          })),
      },
      `${subscription.id}`,
    );

    return success;
  };

  const error =
    updatedSubscriptionError ||
    postSubscriptionError ||
    contextError;

  if (!catalog) return <CircularProgressBox />;

  return (
    <>
      {error && (
        <Box mb={2}>
          <Alert severity="error">{error}</Alert>
        </Box>
      )}

      <Box mb={2}>        
        {subscriptionData && (
          <Box mb={2}>
            <Alert severity="success">
              {t('yourSubscriptionHasBeenCreated')}
            </Alert>
          </Box>
        )}

        {/* This is the flow when user is not subscribed */}
        {step === 'presentation' && (
          adminMode 
          ? <>
              <Alert severity="warning" sx={{ margin: '16px 0px' }}>
                {tBatch('userHasNoSubscription')}
              </Alert>
        
              {/* Create subscription button*/}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  marginBottom: '16px',
                }}
              >
                <Button variant="contained" onClick={() => gotoAbsences()}>
                  {tBatch('createSubscription')}
                </Button>
              </div>
            </>
          : <CsaCatalogPresentation onNext={gotoAbsences} />
        )}
        {step === 'absences' && <CsaCatalogAbsences onNext={async () => gotoDefaultOrder()} adminMode={adminMode} />}
        {step === 'requiredOrders' && (
          <Box
            width={'100%'}
          >
            <CsaCatalogOrdersMobile onNext={finishWizard} mode={catalog?.catalogMinOrdersTotal > 0 ? 'initialOrders' : 'defaultOrder'}/>
          </Box>
        )}

        {/* This is the end of the flow once subscribed */}
        {step === 'review' && !isConstOrders && subscription?.canEdit !== false && (
          <CsaCatalogOrdersMobile onNext={onOrderNext} />
        )}
        {step === 'review' && isConstOrders && !!subscription?.canMemberEditConstOrders && (
          <CsaCatalogOrdersMobile onNext={onOrderNext} mode="defaultOrder" />
        )}
        {step === 'review' && !!subscription && !adminMode && (
          <Box mt={3}>
            <Block
              title={t('mySubscription')}
              icon={<MediumActionIcon id={CamapIconId.subscription} />}
              sx={{ height: '100%' }}
              contentSx={{ textAlign: 'center' }}
            >
              <CsaCatalogSubscription />
            </Block>
          </Box>
        )}
      </Box>

      {/* repeat error messages for visibility */}
      {error && (
        <Box mb={2}>
          <Alert severity="error">{error}</Alert>
        </Box>
      )}
    </>
  );
};

export default CsaCatalogRouter;
