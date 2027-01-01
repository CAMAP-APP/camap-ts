import HtmlEditor from '@components/htmlEditor/HtmlEditor';
import AddressPosition from '@components/map/AddressPosition';
import { VendorProfession } from '@gql';
import {
  Checkbox,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  SelectChangeEvent,
  TextField,
  TextFieldProps,
  Typography,
} from '@mui/material';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { useField } from 'formik';
import React from 'react';
import VendorDescription from '../vendorProfile/VendorDescription';
import { getCountryOptions, VENDOR_MAX_LENGTHS } from './vendorForm.schema';

const useVendorTranslation = () => useCamapTranslation({ tVendorDash: 'vendorDashboard' }).tVendorDash;

interface VendorTextFieldProps extends Omit<TextFieldProps, 'name' | 'error'> {
  name: string;
  maxLength?: number;
}

const VendorTextField = ({ name, maxLength, helperText, ...props }: VendorTextFieldProps) => {
  const tVendorDash = useVendorTranslation();
  const [field, meta] = useField<string>(name);
  const error = meta.touched ? meta.error : undefined;

  return (
    <TextField
      {...field}
      {...props}
      fullWidth
      error={!!error}
      helperText={error ? tVendorDash(error, { defaultValue: error }) : helperText}
      inputProps={{ maxLength }}
    />
  );
};

const VendorCheckbox = ({ name, label }: { name: string; label: string }) => {
  const [field] = useField<boolean>(name);
  return (
    <FormControlLabel
      control={<Checkbox checked={field.value} onChange={field.onChange} name={field.name} />}
      label={label}
    />
  );
};

const SectionTitle = ({ children }: { children: React.ReactNode }) => (
  <Grid item xs={12}>
    <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
      {children}
    </Typography>
  </Grid>
);

const VendorIdentityFields = ({ isEmailLocked }: { isEmailLocked: boolean }) => {
  const tVendorDash = useVendorTranslation();
  return (
    <>
      <SectionTitle>{tVendorDash('basicInformation')}</SectionTitle>
      <Grid item xs={12} sm={6}>
        <VendorTextField name="name" label={tVendorDash('vendorName')} maxLength={VENDOR_MAX_LENGTHS.name} required />
      </Grid>
      <Grid item xs={12} sm={6}>
        <VendorTextField
          name="peopleName"
          label={tVendorDash('contactPerson')}
          maxLength={VENDOR_MAX_LENGTHS.peopleName}
        />
      </Grid>
      <Grid item xs={12} sm={6}>
        <VendorTextField
          name="email"
          type="email"
          label={tVendorDash('email')}
          maxLength={VENDOR_MAX_LENGTHS.email}
          disabled={isEmailLocked}
          required
        />
        <VendorCheckbox name="showEmail" label={tVendorDash('showEmail')} />
      </Grid>
      <Grid item xs={12} sm={6}>
        <VendorTextField name="phone" label={tVendorDash('phone')} maxLength={VENDOR_MAX_LENGTHS.phone} />
        <VendorCheckbox name="showPhone" label={tVendorDash('showPhone')} />
      </Grid>
    </>
  );
};

interface VendorAddressFieldsProps {
  /** Pays enregistré, proposé même s'il n'est pas dans la liste */
  currentCountry?: string | null;
  readOnly?: boolean;
}

const VendorAddressFields = ({ currentCountry, readOnly = false }: VendorAddressFieldsProps) => {
  const tVendorDash = useVendorTranslation();
  const [countryField] = useField<string>('country');
  return (
    <>
      <SectionTitle>{tVendorDash('address')}</SectionTitle>
      <Grid item xs={12}>
        <VendorTextField name="address1" label={tVendorDash('address1')} maxLength={VENDOR_MAX_LENGTHS.address1} />
      </Grid>
      <Grid item xs={12}>
        <VendorTextField name="address2" label={tVendorDash('address2')} maxLength={VENDOR_MAX_LENGTHS.address2} />
      </Grid>
      <Grid item xs={12} sm={4}>
        <VendorTextField
          name="zipCode"
          label={tVendorDash('zipCode')}
          maxLength={VENDOR_MAX_LENGTHS.zipCode}
          required
        />
      </Grid>
      <Grid item xs={12} sm={4}>
        <VendorTextField name="city" label={tVendorDash('city')} maxLength={VENDOR_MAX_LENGTHS.city} required />
      </Grid>
      <Grid item xs={12} sm={4}>
        <FormControl fullWidth disabled={readOnly}>
          <InputLabel>{tVendorDash('country')}</InputLabel>
          <Select {...countryField} label={tVendorDash('country')}>
            {getCountryOptions(currentCountry).map((countryCode) => (
              <MenuItem key={countryCode} value={countryCode}>
                {tVendorDash(`countries.${countryCode}`, { defaultValue: countryCode })}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Grid>
      <SectionTitle>{tVendorDash('mapPoint')}</SectionTitle>
      <Grid item xs={12}>
        <AddressPosition readOnly={readOnly} />
      </Grid>
    </>
  );
};

interface ProfessionSelectProps {
  name: string;
  label: string;
  professions: Array<Pick<VendorProfession, 'id' | 'name'>>;
  readOnly: boolean;
  required?: boolean;
}

const ProfessionSelect = ({ name, label, professions, readOnly, required = false }: ProfessionSelectProps) => {
  const tVendorDash = useVendorTranslation();
  const [field, meta, { setValue }] = useField<number | null | undefined>(name);
  const hasError = meta.touched && !!meta.error;

  const onChange = ({ target: { value } }: SelectChangeEvent<number | ''>): void => {
    setValue(value === '' ? null : Number(value));
  };

  return (
    <FormControl fullWidth disabled={readOnly} error={hasError} required={required}>
      <InputLabel>{label}</InputLabel>
      <Select<number | ''>
        name={field.name}
        value={field.value ?? ''}
        onChange={onChange}
        onBlur={field.onBlur}
        label={label}
      >
        <MenuItem value="">
          <em>{tVendorDash('selectProfession')}</em>
        </MenuItem>
        {professions.map((profession) => (
          <MenuItem key={profession.id} value={profession.id}>
            {profession.name}
          </MenuItem>
        ))}
      </Select>
      {hasError && (
        <Typography variant="caption" color="error">
          {tVendorDash(meta.error as string)}
        </Typography>
      )}
    </FormControl>
  );
};

interface VendorCompanyFieldsProps {
  professions: Array<Pick<VendorProfession, 'id' | 'name'>>;
  professionRequired?: boolean;
  readOnly?: boolean;
}

const VendorCompanyFields = ({
  professions,
  professionRequired = false,
  readOnly = false,
}: VendorCompanyFieldsProps) => {
  const tVendorDash = useVendorTranslation();
  return (
    <>
      <SectionTitle>{tVendorDash('professionalInformation')}</SectionTitle>
      <Grid item xs={12}>
        <VendorTextField
          name="companyNumber"
          label={tVendorDash('companyNumber')}
          maxLength={VENDOR_MAX_LENGTHS.companyNumber}
          required
        />
      </Grid>
      <Grid item xs={12} sm={4}>
        <ProfessionSelect
          name="profession"
          label={tVendorDash('profession')}
          professions={professions}
          readOnly={readOnly}
          required={professionRequired}
        />
      </Grid>
      <Grid item xs={12} sm={4}>
        <ProfessionSelect
          name="production2"
          label={tVendorDash('profession2')}
          professions={professions}
          readOnly={readOnly}
        />
      </Grid>
      <Grid item xs={12} sm={4}>
        <ProfessionSelect
          name="production3"
          label={tVendorDash('profession3')}
          professions={professions}
          readOnly={readOnly}
        />
      </Grid>
    </>
  );
};

const VendorLinkFields = () => {
  const tVendorDash = useVendorTranslation();
  return (
    <>
      <SectionTitle>{tVendorDash('links')}</SectionTitle>
      <Grid item xs={12} sm={6}>
        <VendorTextField name="linkText" label={tVendorDash('linkText')} maxLength={VENDOR_MAX_LENGTHS.linkText} />
      </Grid>
      <Grid item xs={12} sm={6}>
        <VendorTextField name="linkUrl" label={tVendorDash('linkUrl')} maxLength={VENDOR_MAX_LENGTHS.linkUrl} />
      </Grid>
    </>
  );
};

const VendorDescriptionField = ({ readOnly }: { readOnly: boolean }) => {
  const tVendorDash = useVendorTranslation();
  const [{ value }, , { setValue }] = useField<string>('longDesc');
  return (
    <>
      <SectionTitle>{tVendorDash('description')}</SectionTitle>
      <Grid item xs={12}>
        {readOnly ? (
          <VendorDescription vendor={{ longDesc: value }} />
        ) : (
          <HtmlEditor id="vendor-long-desc" label={tVendorDash('longDescription')} value={value} onChange={setValue} />
        )}
      </Grid>
    </>
  );
};

interface VendorFormFieldsProps {
  professions: Array<Pick<VendorProfession, 'id' | 'name'>>;
  professionRequired?: boolean;
  /** Pays enregistré, proposé même s'il n'est pas dans la liste */
  currentCountry?: string | null;
  isEmailLocked?: boolean;
  readOnly?: boolean;
}

/** Champs communs à la création et à la modification d'un producteur, à placer dans un Formik et un Grid. */
const VendorFormFields = ({
  professions,
  professionRequired = false,
  currentCountry,
  isEmailLocked = false,
  readOnly = false,
}: VendorFormFieldsProps) => {
  return (
    <>
      <VendorIdentityFields isEmailLocked={isEmailLocked} />
      <VendorAddressFields currentCountry={currentCountry} readOnly={readOnly} />
      <VendorCompanyFields professions={professions} professionRequired={professionRequired} readOnly={readOnly} />
      <VendorDescriptionField readOnly={readOnly} />
      <VendorLinkFields />
    </>
  );
};

export default VendorFormFields;
