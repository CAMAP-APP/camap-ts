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
  Switch,
  TextField,
  TextFieldProps,
  Typography,
} from '@mui/material';
import { formatDateFr, formatUserAndPartnerNames } from '@utils/fomat';
import { useCamapTranslation } from '@utils/hooks/use-camap-translation';
import { parseISO } from 'date-fns';
import { useField, useFormikContext } from 'formik';
import React from 'react';
import { CATALOG_NAME_MAX_LENGTH, MAX_VOLUNTEERS } from './catalogForm.schema';
import { CatalogFormValues, DOC_CLASSIC, DOC_VARIABLE, formatDay, getPaymentsClosing, getSelectableDistribs, isFutureDay } from './catalogForm.utils';
import DaysHoursField from './DaysHoursField';
import DelayFieldset, { DELAY_INPUT_SX } from './DelayFieldset';
import HtmlEditor from './HtmlEditor';
import { DEFAULT_CLASSIC_ORDER_END_HOURS, getFirstOrderPeriod, OrderPeriodStatus } from './orderPeriod.utils';

/** Groupes de champs du formulaire de catalogue, à placer dans un Formik et un Grid */

const DOC_DATES = `${DOC_CLASSIC}#date-de-d%C3%A9but-date-de-premi%C3%A8re-distribution-date-de-fins`;
const DOC_ORDER_END_CLASSIC = `${DOC_CLASSIC}#champs-d%C3%A9lai-minimum-pour-saisir-une-souscription`;

const LONG_DAY_FORMAT = 'EEEE d MMMM yyyy';
const DATE_TIME_FORMAT = "EEEE d MMMM yyyy 'à' HH'h'mm";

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

const FirstDistribField = ({
  catalog: { multiDistribs },
  errorValues,
}: CatalogProps & { errorValues: Record<string, string> }) => {
  const t = useFormTranslation();
  const {
    values: { startDate, endDate },
  } = useFormikContext<CatalogFormValues>();
  const [{ value }, { error, touched }, { setValue }] = useField<number | null>('firstDistribId');

  const selectable = getSelectableDistribs(multiDistribs, startDate, endDate);
  // un choix devenu invalide reste affiché, avec l'erreur
  const options = multiDistribs.filter((md) => md.id === value || selectable.includes(md));
  const hasParticipation = multiDistribs.some(({ isParticipating }) => isParticipating);
  // une valeur manquante n'est signalée qu'à l'enregistrement
  const shownError = value !== null || touched ? error : undefined;

  return (
    <TextField
      id="catalog-first-distrib"
      label={t('firstDistrib')}
      select
      fullWidth
      required={selectable.length > 0}
      value={value ?? ''}
      onChange={({ target }) => setValue(target.value === '' ? null : Number(target.value))}
      error={!!shownError}
      helperText={shownError ? t(`error_${shownError}`, errorValues) : options.length === 0 && t('noDistribPlanned')}
      InputLabelProps={{ shrink: true }}
      SelectProps={{ displayEmpty: true }}
    >
      <MenuItem value="">{t(selectable.length > 0 ? 'chooseFirstDistrib' : 'noFirstDistrib')}</MenuItem>
      {options.map(({ id, day, isParticipating }) => (
        <MenuItem key={id} value={id}>
          {formatDateFr(parseISO(day), LONG_DAY_FORMAT)}
          {hasParticipation && !isParticipating && ` (${t('notParticipating')})`}
        </MenuItem>
      ))}
    </TextField>
  );
};

/** Quand les membres pourront commander pour la première distribution, et ce qui les en empêche */
const FirstOrderPeriod = ({ catalog }: CatalogProps) => {
  const t = useFormTranslation();
  const { values } = useFormikContext<CatalogFormValues>();
  const period = getFirstOrderPeriod({ catalog, values });
  if (!period) return null;

  const { start, end, isDefaultEndDelay, status } = period;
  const isShown = status === OrderPeriodStatus.OK || status === OrderPeriodStatus.SHORT;
  const { firstDistributionDay } = catalog;
  const dates = {
    start: formatDateFr(start, DATE_TIME_FORMAT),
    end: formatDateFr(end, DATE_TIME_FORMAT),
    firstDistribution: firstDistributionDay ? formatDateFr(parseISO(firstDistributionDay), LONG_DAY_FORMAT) : '',
  };
  return (
    <Grid item xs={12} aria-live="polite">
      <Alert severity={status === OrderPeriodStatus.OK ? 'info' : 'warning'} variant="standard">
        {isShown && <div>{t(isDefaultEndDelay ? 'orderPeriodDefaultEnd' : 'orderPeriod', dates)}</div>}
        {status !== OrderPeriodStatus.OK && <div>{t(`orderPeriod_${status}`, dates)}</div>}
      </Alert>
    </Grid>
  );
};

export const CatalogDatesFields = ({ catalog }: CatalogProps) => {
  const t = useFormTranslation();
  const { values } = useFormikContext<CatalogFormValues>();
  const { startDate, endDate } = values;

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
        <FirstDistribField catalog={catalog} errorValues={errorValues} />
      </Grid>
      <Grid item xs={12} sm={6} alignSelf="center">
        <DocumentationLink href={DOC_DATES} />
      </Grid>
      <FirstOrderPeriod catalog={catalog} />
    </>
  );
};

export const CatalogDescriptionField = ({ catalog }: CatalogProps) => {
  const t = useFormTranslation();
  const [, , { setValue }] = useField<string>('description');
  return (
    <>
      <SectionTitle>{t('description')}</SectionTitle>
      <Grid item xs={12}>
        <HtmlEditor
          id="catalog-description"
          label={t('description')}
          initialValue={catalog.description ?? ''}
          onChange={setValue}
        />
      </Grid>
    </>
  );
};

/** À la création seulement : les rôles se gèrent ensuite depuis la fiche du catalogue */
export const CatalogVolunteersField = () => {
  const t = useFormTranslation();
  return (
    <>
      <SectionTitle>{t('volunteers')}</SectionTitle>
      <Grid item xs={12} sm={6}>
        <FormTextField
          name="distributorNum"
          type="number"
          label={t('distributorNum')}
          helperText={t('distributorNumHelper')}
          inputProps={{ min: 0, max: MAX_VOLUNTEERS, step: 1 }}
        />
      </Grid>
    </>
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
            <Alert severity={catalog.id == null ? 'info' : 'warning'} variant="standard">
              {t(catalog.id == null ? 'usersCanOrderLater' : 'usersCanOrderDisabled')}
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

/** L'interrupteur montre l'état réel ; revenir à l'état automatique efface le choix de l'AMAP */
export const CatalogPaymentsField = () => {
  const t = useFormTranslation();
  const { values, setFieldValue } = useFormikContext<CatalogFormValues>();
  const closing = getPaymentsClosing(values);
  if (!closing) return null;

  const { isClosed, isClosedByDefault, day } = closing;
  const automaticStatus = isClosedByDefault ? 'autoClosed' : 'auto';
  const chosenStatus = isClosed ? 'forcedClosed' : 'keptOpen';
  const status = isClosed === isClosedByDefault ? automaticStatus : chosenStatus;
  const onChange = (_: React.ChangeEvent<HTMLInputElement>, checked: boolean) =>
    setFieldValue('paymentsClosed', checked === isClosedByDefault ? null : checked);

  return (
    <>
      <SectionTitle>{t('payments')}</SectionTitle>
      <Grid item xs={12}>
        <FormControlLabel
          control={<Switch name="paymentsClosed" checked={isClosed} onChange={onChange} />}
          label={t('paymentsClosed')}
        />
        <FormHelperText>{t('paymentsClosedHelper')}</FormHelperText>
        <FormHelperText aria-live="polite">
          {t(`paymentsClosing_${status}`, { date: formatDateFr(day, LONG_DAY_FORMAT) })}
        </FormHelperText>
      </Grid>
    </>
  );
};

/** Contrats variables seulement ; même présentation que la fermeture, affichée à côté */
const OrderStartField = () => {
  const t = useFormTranslation();
  const [field, meta] = useField<string | number>('orderStartDaysBeforeDistrib');
  const error = meta.touched ? meta.error : undefined;
  const helperId = 'catalog-order-start-helper';
  return (
    <DelayFieldset
      label={t('orderStart')}
      helperText={error ? t(`error_${error}`) : t('orderStartHelper')}
      helperId={helperId}
      error={!!error}
    >
      <TextField
        {...field}
        id="catalog-orderStartDaysBeforeDistrib"
        type="number"
        label={t('days')}
        error={!!error}
        inputProps={{ min: 1, step: 1, 'aria-describedby': helperId }}
        sx={DELAY_INPUT_SX}
      />
    </DelayFieldset>
  );
};

export const CatalogOrdersFields = ({ catalog }: CatalogProps) => {
  const t = useFormTranslation();
  const { values, initialValues } = useFormikContext<CatalogFormValues>();
  const [orderEndField, , orderEndHelpers] = useField<number | null>('orderEndHoursBeforeDistrib');
  const isVariable = catalog.type === CatalogType.TYPE_VARORDER;

  // délai qui sera enregistré ; un délai vidé (contrat variable) redonne les dates par défaut, zéro équivaut à vide
  const newOrderEnd = values.orderEndHoursBeforeDistrib || (isVariable ? null : DEFAULT_CLASSIC_ORDER_END_HOURS);
  const isOrderEndChanged = newOrderEnd !== (initialValues.orderEndHoursBeforeDistrib || null);
  const isOrderStartChanged =
    (values.orderStartDaysBeforeDistrib || null) !== (initialValues.orderStartDaysBeforeDistrib || null);

  // sans distribution à venir (nouveau catalogue, par exemple), rien n'est remplacé
  const hasFutureDistribution =
    !!catalog.lastDistributionDay && catalog.lastDistributionDay >= formatDay(new Date());

  return (
    <>
      <SectionTitle>{t('orders')}</SectionTitle>
      {isVariable && (
        <Grid item xs={12} sm={6}>
          <OrderStartField />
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
      {hasFutureDistribution && (isOrderEndChanged || isOrderStartChanged) && (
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
