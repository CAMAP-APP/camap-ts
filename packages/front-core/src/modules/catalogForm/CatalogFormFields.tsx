import DatePicker from '@components/forms/Pickers/DatePicker';
import { CatalogFormFieldsFragment, CatalogType } from '@gql';
import {
  Alert,
  Autocomplete,
  Checkbox,
  FormControlLabel,
  FormGroup,
  FormHelperText,
  Grid,
  Link,
  MenuItem,
  TextField,
  TextFieldProps,
  Typography,
} from '@mui/material';
import { formatDateFr, formatUserAndPartnerNames } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { parseISO } from 'date-fns';
import { useField, useFormikContext } from 'formik';
import React from 'react';
import { CATALOG_NAME_MAX_LENGTH } from './catalogForm.schema';
import { CatalogFormValues, formatDay, isFutureDay } from './catalogForm.utils';
import DaysHoursField from './DaysHoursField';
import HtmlEditor from './HtmlEditor';

/** Groupes de champs du formulaire de catalogue, à placer dans un Formik et un Grid */

const DOC_CLASSIC = 'https://wiki.amap44.org/fr/app/admin-contrat-classique';
const DOC_VARIABLE = 'https://wiki.amap44.org/fr/app/admin-contrat-variable';
const DOC_DATES = `${DOC_CLASSIC}#date-de-d%C3%A9but-date-de-premi%C3%A8re-distribution-date-de-fins`;
const DOC_ORDER_END_CLASSIC = `${DOC_CLASSIC}#champs-d%C3%A9lai-minimum-pour-saisir-une-souscription`;

const LONG_DAY_FORMAT = 'EEEE d MMMM yyyy';

/** Délai appliqué par l'API à un contrat classique quand il est vide ou nul */
const DEFAULT_CLASSIC_ORDER_END_HOURS = 72;

interface CatalogProps {
  catalog: CatalogFormFieldsFragment;
}

const useFormTranslation = () => useCamapTranslation({ t: 'catalog-form' }).t;

const DocumentationLink = ({ href }: { href: string }) => {
  const t = useFormTranslation();
  return (
    <Link href={href} target="_blank" rel="noopener noreferrer" variant="body2">
      {t('documentation')}
    </Link>
  );
};

const SectionTitle = ({ children }: { children: React.ReactNode }) => (
  <Grid item xs={12}>
    <Typography variant="h4" component="h2" mt={2}>
      {children}
    </Typography>
  </Grid>
);

const FormTextField = ({ name, helperText, ...props }: Omit<TextFieldProps, 'name' | 'error'> & { name: string }) => {
  const t = useFormTranslation();
  const [field, meta] = useField<string | number>(name);
  const error = meta.touched ? meta.error : undefined;
  return (
    <TextField
      {...field}
      {...props}
      id={`catalog-${name}`}
      fullWidth
      error={!!error}
      helperText={error ? t(`error_${error}`) : helperText}
    />
  );
};

interface DayFieldProps {
  name: 'startDate' | 'endDate';
  helperText: string;
  /** Valeurs insérées dans les messages d'erreur */
  errorValues: Record<string, string>;
}

const DayField = ({ name, helperText, errorValues }: DayFieldProps) => {
  const t = useFormTranslation();
  // l'erreur est affichée dès le choix de la date, sans attendre l'enregistrement
  const [{ value }, { error }, { setValue }] = useField<Date | null>(name);
  return (
    <>
      <DatePicker
        inputFormat={LONG_DAY_FORMAT}
        label={t(name)}
        value={value}
        onChange={(date: unknown) => setValue(date instanceof Date ? date : null)}
        textFieldProps={{ fullWidth: true, required: true, id: `catalog-${name}` }}
      />
      {error && <FormHelperText error>{t(`error_${error}`, errorValues)}</FormHelperText>}
      <FormHelperText>{helperText}</FormHelperText>
    </>
  );
};

export const CatalogIdentityFields = ({ catalog }: CatalogProps) => {
  const t = useFormTranslation();
  const [contactField, contactMeta, contactHelpers] = useField<number | null>('contactId');
  const contact = catalog.members.find(({ id }) => id === contactField.value) ?? null;
  const contactError = contactMeta.touched ? contactMeta.error : undefined;

  return (
    <>
      <Grid item xs={12} sm={6}>
        <FormTextField name="name" label={t('name')} required inputProps={{ maxLength: CATALOG_NAME_MAX_LENGTH }} />
      </Grid>
      <Grid item xs={12} sm={6}>
        <TextField
          id="catalog-vendor"
          label={t('vendor')}
          value={`${catalog.vendorName} (${catalog.vendorCity})`}
          fullWidth
          disabled
        />
      </Grid>
      <Grid item xs={12}>
        <Autocomplete
          id="catalog-contact"
          options={catalog.members}
          value={contact}
          getOptionLabel={formatUserAndPartnerNames as (member: (typeof catalog.members)[number]) => string}
          isOptionEqualToValue={(option, value) => option.id === value.id}
          renderOption={(props, member) => (
            // la clé par défaut est le nom : deux membres peuvent être homonymes
            <li {...props} key={member.id}>
              {formatUserAndPartnerNames(member as Parameters<typeof formatUserAndPartnerNames>[0])}
            </li>
          )}
          onChange={(_, member) => contactHelpers.setValue(member?.id ?? null)}
          onBlur={() => contactHelpers.setTouched(true)}
          renderInput={(params) => (
            <TextField
              {...params}
              label={t('contact')}
              required
              error={!!contactError}
              helperText={contactError && t(`error_${contactError}`)}
            />
          )}
        />
      </Grid>
    </>
  );
};

export const CatalogDatesFields = ({ catalog }: CatalogProps) => {
  const t = useFormTranslation();
  const { values } = useFormikContext<CatalogFormValues>();
  const [firstDistribField, , firstDistribHelpers] = useField<number | null>('firstDistribId');
  const { startDate, endDate } = values;

  const isSelectable = ({ id, day }: { id: number; day: string }): boolean =>
    id === firstDistribField.value ||
    ((!startDate || day >= formatDay(startDate)) && (!endDate || day <= formatDay(endDate)));

  const formatDistributionDay = (day?: string | null): string => (day ? formatDateFr(parseISO(day)) : '');
  const errorValues = {
    firstDistribution: formatDistributionDay(catalog.firstDistributionDay),
    lastDistribution: formatDistributionDay(catalog.lastDistributionDay),
  };

  return (
    <>
      <Grid item xs={12} sm={6}>
        <DayField name="startDate" helperText={t('startDateHelper')} errorValues={errorValues} />
      </Grid>
      <Grid item xs={12} sm={6}>
        <DayField name="endDate" helperText={t('endDateHelper')} errorValues={errorValues} />
      </Grid>
      {isFutureDay(startDate) && (
        <Grid item xs={12} aria-live="polite">
          <Alert severity="warning" variant="standard">
            {t('startDateFuture', { date: formatDateFr(startDate, LONG_DAY_FORMAT) })}
          </Alert>
        </Grid>
      )}
      <Grid item xs={12} sm={6}>
        <TextField
          id="catalog-first-distrib"
          label={t('firstDistrib')}
          select
          fullWidth
          value={firstDistribField.value ?? ''}
          onChange={({ target }) => firstDistribHelpers.setValue(target.value === '' ? null : Number(target.value))}
          InputLabelProps={{ shrink: true }}
          SelectProps={{ displayEmpty: true }}
        >
          <MenuItem value="">{t('noFirstDistrib')}</MenuItem>
          {catalog.multiDistribs.filter(isSelectable).map(({ id, day }) => (
            <MenuItem key={id} value={id}>
              {formatDateFr(parseISO(day), LONG_DAY_FORMAT)}
            </MenuItem>
          ))}
        </TextField>
      </Grid>
      <Grid item xs={12} sm={6} alignSelf="center">
        <DocumentationLink href={DOC_DATES} />
      </Grid>
    </>
  );
};

export const CatalogDescriptionField = ({ catalog }: CatalogProps) => {
  const t = useFormTranslation();
  const [, , { setValue }] = useField<string>('description');
  return (
    <Grid item xs={12}>
      <HtmlEditor
        id="catalog-description"
        label={t('description')}
        initialValue={catalog.description ?? ''}
        onChange={setValue}
      />
    </Grid>
  );
};

type OptionName =
  | 'usersCanOrder'
  | 'stockManagement'
  | 'displayPricesOnGroupPage'
  | 'notifyVendorOnOrderEnd'
  | 'notifyContactOnOrderEnd'
  | 'contractPdfEnabled';

const OptionCheckbox = ({ name }: { name: OptionName }) => {
  const t = useFormTranslation();
  const [field] = useField<boolean>(name);
  return (
    <FormControlLabel
      control={<Checkbox name={field.name} checked={field.value} onChange={field.onChange} />}
      label={t(name)}
    />
  );
};

export const CatalogOptionsFields = ({ catalog }: CatalogProps) => {
  const t = useFormTranslation();
  const { values } = useFormikContext<CatalogFormValues>();
  const isVariable = catalog.type === CatalogType.TYPE_VARORDER;
  return (
    <>
      <SectionTitle>{t('options')}</SectionTitle>
      <Grid item xs={12}>
        <FormGroup>
          <OptionCheckbox name="usersCanOrder" />
          {!values.usersCanOrder && (
            <Alert severity="warning" variant="standard">
              {t('usersCanOrderDisabled')}
            </Alert>
          )}
          <OptionCheckbox name="stockManagement" />
          <OptionCheckbox name="displayPricesOnGroupPage" />
          {!isVariable && <OptionCheckbox name="notifyVendorOnOrderEnd" />}
          <OptionCheckbox name="notifyContactOnOrderEnd" />
          <OptionCheckbox name="contractPdfEnabled" />
        </FormGroup>
        {isVariable && <FormHelperText>{t('vendorAlwaysNotified')}</FormHelperText>}
      </Grid>
    </>
  );
};

export const CatalogOrdersFields = ({ catalog }: CatalogProps) => {
  const t = useFormTranslation();
  const { values, initialValues } = useFormikContext<CatalogFormValues>();
  const [orderEndField, , orderEndHelpers] = useField<number | null>('orderEndHoursBeforeDistrib');
  const isVariable = catalog.type === CatalogType.TYPE_VARORDER;

  // délai qui sera enregistré ; un délai vidé (contrat variable) ne modifie pas les distributions existantes
  const newOrderEnd = isVariable
    ? values.orderEndHoursBeforeDistrib
    : values.orderEndHoursBeforeDistrib || DEFAULT_CLASSIC_ORDER_END_HOURS;
  const isOrderEndChanged = newOrderEnd !== null && newOrderEnd !== initialValues.orderEndHoursBeforeDistrib;
  const isOrderStartChanged =
    values.orderStartDaysBeforeDistrib !== initialValues.orderStartDaysBeforeDistrib &&
    values.orderStartDaysBeforeDistrib !== '';

  return (
    <>
      <SectionTitle>{t('orders')}</SectionTitle>
      {isVariable && (
        <Grid item xs={12} sm={6}>
          <FormTextField
            name="orderStartDaysBeforeDistrib"
            type="number"
            label={t('orderStart')}
            helperText={t('orderStartHelper')}
            inputProps={{ min: 1, step: 1 }}
          />
        </Grid>
      )}
      <Grid item xs={12} sm={6}>
        <DaysHoursField
          id="catalog-order-end"
          label={t(isVariable ? 'orderEnd' : 'orderEndClassic')}
          helperText={t(isVariable ? 'orderEndHelper' : 'orderEndClassicHelper')}
          value={orderEndField.value}
          onChange={(totalHours) => orderEndHelpers.setValue(totalHours)}
        />
      </Grid>
      {(isOrderEndChanged || isOrderStartChanged) && (
        <Grid item xs={12} aria-live="polite">
          <Alert severity="warning" variant="standard">
            {t('orderDelaysWarning')}
          </Alert>
        </Grid>
      )}
      <Grid item xs={12}>
        <DocumentationLink href={isVariable ? `${DOC_VARIABLE}#options` : DOC_ORDER_END_CLASSIC} />
      </Grid>
    </>
  );
};

/** Contrats variables seulement */
export const CatalogCommitmentFields = () => {
  const t = useFormTranslation();
  const { values } = useFormikContext<CatalogFormValues>();
  return (
    <>
      <SectionTitle>{t('commitment')}</SectionTitle>
      <Grid item xs={12}>
        <Typography>{t('commitmentHelper')}</Typography>
        <DocumentationLink href={`${DOC_VARIABLE}#engagement`} />
      </Grid>
      <Grid item xs={12} sm={6}>
        <FormTextField
          name="distribMinOrdersTotal"
          type="number"
          label={t('distribMinOrdersTotal')}
          helperText={!values.distribMinOrdersTotal && t('distribMinRemovesAbsences')}
          inputProps={{ min: 0, step: 'any' }}
        />
      </Grid>
      <Grid item xs={12} sm={6}>
        <FormTextField
          name="catalogMinOrdersTotal"
          type="number"
          label={t('catalogMinOrdersTotal')}
          helperText={!!values.catalogMinOrdersTotal && t('catalogMinHelper')}
          inputProps={{ min: 0, step: 'any' }}
        />
      </Grid>
    </>
  );
};
