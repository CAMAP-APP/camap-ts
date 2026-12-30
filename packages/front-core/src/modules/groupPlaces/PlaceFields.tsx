import AddressPosition from '@components/map/AddressPosition';
import { Grid, MenuItem, TextField, TextFieldProps } from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { useField } from 'formik';
import React from 'react';
import { getCountries, PLACE_MAX_LENGTHS } from './groupPlaces.utils';

const PlaceTextField = ({
  name,
  label,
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
      label={label ?? t(name)}
      fullWidth
      error={!!error}
      helperText={error && t(error)}
      inputProps={{ maxLength: PLACE_MAX_LENGTHS[name] }}
    />
  );
};

interface PlaceFieldsProps {
  /** « Nom » par défaut */
  nameLabel?: string;
  /** Pays déjà enregistré, proposé même s'il n'est pas dans la liste */
  currentCountry?: string | null;
}

/** Nom, adresse et position d'un lieu. À placer dans un Formik dont les valeurs étendent PlaceFormValues. */
const PlaceFields = ({ nameLabel, currentCountry }: PlaceFieldsProps) => {
  const { t } = useCamapTranslation({ t: 'group-places' });
  const [country] = useField<string>('country');
  return (
    <Grid container spacing={2}>
      <Grid item xs={12}>
        <PlaceTextField name="name" label={nameLabel} required />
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
        <TextField {...country} select fullWidth id="place-country" label={t('country')}>
          {getCountries(currentCountry).map((code) => (
            <MenuItem key={code} value={code}>
              {t(`countries.${code}`, { defaultValue: code })}
            </MenuItem>
          ))}
        </TextField>
      </Grid>

      <Grid item xs={12}>
        <AddressPosition />
      </Grid>
    </Grid>
  );
};

export default PlaceFields;
