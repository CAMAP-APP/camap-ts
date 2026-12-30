import AddressPosition from '@components/map/AddressPosition';
import ApolloErrorAlert from '@components/utils/errors/ApolloErrorAlert';
import {
  GroupPlaceFragment,
  PlaceLocation,
  useCreatePlaceMutation,
  useUpdatePlaceMutation,
} from '@gql';
import { LoadingButton } from '@mui/lab';
import { Box, Button, Grid, MenuItem, TextField, TextFieldProps, Typography } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { Form, Formik, useField } from 'formik';
import React from 'react';
import {
  getCountries,
  PLACE_MAX_LENGTHS,
  PlaceFormValues,
  placeSchema,
  toFormValues,
  toPlaceInput,
} from './groupPlaces.utils';

interface PlaceFormProps {
  groupId: number;
  /** absent pour un nouveau lieu */
  place?: GroupPlaceFragment;
  onSaved: (location: PlaceLocation, place: GroupPlaceFragment) => void;
  onCancel: () => void;
}

const PlaceTextField = ({
  name,
  ...props
}: Omit<TextFieldProps, 'name'> & { name: keyof typeof PLACE_MAX_LENGTHS }) => {
  const { t } = useCamapTranslation({ t: 'group-places' });
  const [field, meta] = useField<string>(name);
  const error = meta.touched ? meta.error : undefined;
  return (
    <TextField
      {...field}
      {...props}
      id={`place-${name}`}
      label={t(name)}
      fullWidth
      error={!!error}
      helperText={error && t(error)}
      inputProps={{ maxLength: PLACE_MAX_LENGTHS[name] }}
    />
  );
};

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
      {({ values, isSubmitting, handleChange }) => {
        return (
          <Form noValidate>
            <Typography variant="h3" component="h2" gutterBottom>
              {t(place ? 'editTitle' : 'createTitle')}
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <PlaceTextField name="name" required />
              </Grid>
              <Grid item xs={12} sm={6}>
                <PlaceTextField name="address1" />
              </Grid>
              <Grid item xs={12} sm={6}>
                <PlaceTextField name="address2" />
              </Grid>
              <Grid item xs={12} sm={4}>
                <PlaceTextField name="zipCode" required />
              </Grid>
              <Grid item xs={12} sm={4}>
                <PlaceTextField name="city" required />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  select
                  fullWidth
                  id="place-country"
                  name="country"
                  label={t('country')}
                  value={values.country}
                  onChange={handleChange}
                >
                  {getCountries(place?.country).map((country) => (
                    <MenuItem key={country} value={country}>
                      {t(`countries.${country}`, { defaultValue: country })}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>

              <Grid item xs={12}>
                <AddressPosition />
              </Grid>
            </Grid>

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
