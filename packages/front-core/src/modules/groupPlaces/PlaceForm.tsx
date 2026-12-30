import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import {
  GroupPlaceFragment,
  PlaceLocation,
  useCreatePlaceMutation,
  useUpdatePlaceMutation,
} from '@gql';
import { LoadingButton } from '@mui/lab';
import { Box, Button, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { Form, Formik } from 'formik';
import React from 'react';
import { PlaceFormValues, placeSchema, toFormValues, toPlaceInput } from './groupPlaces.utils';
import PlaceFields from './PlaceFields';

interface PlaceFormProps {
  groupId: number;
  /** absent pour un nouveau lieu */
  place?: GroupPlaceFragment;
  onSaved: (location: PlaceLocation, place: GroupPlaceFragment) => void;
  onCancel: () => void;
}

const PlaceForm = ({ groupId, place, onSaved, onCancel }: PlaceFormProps) => {
  const { t } = useCamapTranslation({ t: 'group-places' });
  const [initialValues] = React.useState(() => toFormValues(place));
  // les erreurs sont affichées depuis `error`, onError évite un rejet non traité
  const [createPlace, { error: createError }] = useCreatePlaceMutation({ onError: () => undefined });
  const [updatePlace, { error: updateError }] = useUpdatePlaceMutation({ onError: () => undefined });
  const error = createError ?? updateError;

  const save = async (values: PlaceFormValues) => {
    const input = toPlaceInput(values);
    if (place) return (await updatePlace({ variables: { id: place.id, input } })).data?.updatePlace;
    return (await createPlace({ variables: { groupId, input } })).data?.createPlace;
  };

  const onSubmit = async (values: PlaceFormValues): Promise<void> => {
    const result = await save(values);
    if (result) onSaved(result.location, result.place);
  };

  return (
    <Formik initialValues={initialValues} validationSchema={placeSchema} onSubmit={onSubmit}>
      {({ isSubmitting }) => {
        return (
          <Form noValidate>
            <Typography variant="h3" component="h2" gutterBottom>
              {t(place ? 'editTitle' : 'createTitle')}
            </Typography>
            <PlaceFields currentCountry={place?.country} />

            {error && (
              <Box mt={2}>
                <ApolloErrorAlert error={error} />
              </Box>
            )}
            <Box mt={2} display="flex" gap={2}>
              <LoadingButton type="submit" variant="contained" loading={isSubmitting}>
                {t('save')}
              </LoadingButton>
              <Button variant="outlined" onClick={onCancel} disabled={isSubmitting}>
                {t('cancel')}
              </Button>
            </Box>
          </Form>
        );
      }}
    </Formik>
  );
};

export default PlaceForm;
