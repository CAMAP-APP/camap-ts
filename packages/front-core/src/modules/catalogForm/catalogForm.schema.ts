import { CatalogFormFieldsFragment } from '@gql';
import * as yup from 'yup';
import { formatDay, getSelectableDistribs } from './catalogForm.utils';

export const CATALOG_NAME_MAX_LENGTH = 64;
/** Même limite que l'API (CreateCatalogInput) */
export const MAX_VOLUNTEERS = 20;

const optionalNumber = () =>
  yup
    .number()
    .transform((value, originalValue) => (originalValue === '' ? undefined : value))
    .typeError('positiveNumber');

/** Les messages sont les clés `error_...` de catalog-form.json. */
export const getCatalogFormSchema = ({
  firstDistributionDay,
  lastDistributionDay,
  multiDistribs,
}: Pick<CatalogFormFieldsFragment, 'firstDistributionDay' | 'lastDistributionDay' | 'multiDistribs'>) =>
  yup.object({
    name: yup.string().trim().required('required'),
    contactId: yup.number().nullable().required('required'),
    startDate: yup
      .date()
      .nullable()
      .required('required')
      .test(
        'distributions',
        'distributionsBeforeStart',
        (value?: Date | null) => !value || !firstDistributionDay || formatDay(value) <= firstDistributionDay,
      ),
    endDate: yup
      .date()
      .nullable()
      .required('required')
      .test('order', 'endBeforeStart', function (value?: Date | null) {
        const { startDate } = this.parent;
        return !value || !startDate || formatDay(startDate) <= formatDay(value);
      })
      .test(
        'distributions',
        'distributionsAfterEnd',
        (value?: Date | null) => !value || !lastDistributionDay || formatDay(value) >= lastDistributionDay,
      ),
    firstDistribId: yup
      .number()
      .nullable()
      .test('required', 'firstDistribRequired', function (value?: number | null) {
        const { startDate, endDate } = this.parent;
        return !!value || getSelectableDistribs(multiDistribs, startDate, endDate).length === 0;
      })
      .test('dates', 'firstDistribOutOfDates', function (value?: number | null) {
        const { startDate, endDate } = this.parent;
        return !value || getSelectableDistribs(multiDistribs, startDate, endDate).some(({ id }) => id === value);
      })
      .test('distributions', 'firstDistribTooLate', (value?: number | null) => {
        const day = multiDistribs.find(({ id }) => id === value)?.day;
        return !day || !firstDistributionDay || day <= firstDistributionDay;
      }),
    orderStartDaysBeforeDistrib: optionalNumber().integer('orderStartPositive').min(1, 'orderStartPositive'),
    distribMinOrdersTotal: optionalNumber().min(0, 'positiveNumber'),
    distributorNum: optionalNumber()
      .integer('volunteers')
      .min(0, 'volunteers')
      .max(MAX_VOLUNTEERS, 'volunteers'),
    catalogMinOrdersTotal: optionalNumber().min(0, 'positiveNumber'),
  });
