import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import { PlaceLocation, useLocateAddressLazyQuery } from '@gql';
import { LoadingButton } from '@mui/lab';
import { Alert, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { useFormikContext } from 'formik';
import React from 'react';
import {
  AddressPositionValues,
  getAddressKey,
  getPosition,
  isLocationReliable,
  LOCATION_MESSAGES,
  toAddress,
} from './addressPosition.utils';
import PositionMap from './PositionMap';

/** Recherche de l'adresse du formulaire, et carte pour corriger sa position. À placer dans un Formik. */
const AddressPosition = ({ readOnly = false }: { readOnly?: boolean }) => {
  const { t } = useCamapTranslation({ t: 'address-position' });
  const { values, setValues } = useFormikContext<AddressPositionValues>();
  const [search, setSearch] = React.useState<{ location: PlaceLocation; addressKey: string } | null>(null);
  const [locateAddress, { loading, error }] = useLocateAddressLazyQuery({ fetchPolicy: 'network-only' });

  if (readOnly) return <PositionMap position={values.position} />;

  const locate = async (): Promise<void> => {
    setSearch(null);
    const addressKey = getAddressKey(values);
    const { data } = await locateAddress({ variables: { address: toAddress(values) } });
    if (!data) return;
    setSearch({ location: data.locateAddress.location, addressKey });
    const position = getPosition(data.locateAddress);
    if (position) {
      setValues((current) => ({ ...current, position, locatedAddress: addressKey }));
    }
  };

  // le message ne concerne plus une adresse changée depuis la recherche
  const location = search?.addressKey === getAddressKey(values) ? search.location : null;

  return (
    <>
      <LoadingButton
        variant="outlined"
        onClick={locate}
        loading={loading}
        disabled={!values.zipCode.trim() || !values.city.trim()}
      >
        {t('locate')}
      </LoadingButton>
      <Typography variant="body2" sx={{ my: 1 }}>
        {t(values.position ? 'mapHelp' : 'mapHelpNoPosition')}
      </Typography>
      {location && (
        <Alert severity={isLocationReliable(location) ? 'success' : 'warning'} sx={{ mb: 1 }}>
          {t(LOCATION_MESSAGES[location] ?? '')}
        </Alert>
      )}
      {error && <ApolloErrorAlert error={error} />}
      <PositionMap
        position={values.position}
        onChange={(position) => {
          setSearch(null);
          setValues((current) => ({ ...current, position, locatedAddress: null }));
        }}
      />
      <Typography variant="caption">{t('sources')}</Typography>
    </>
  );
};

export default AddressPosition;
