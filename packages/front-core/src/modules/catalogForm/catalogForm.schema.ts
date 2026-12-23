import { CatalogFormFieldsFragment } from '@gql';
import * as yup from 'yup';
import { formatDay } from './catalogForm.utils';

export const CATALOG_NAME_MAX_LENGTH = 64;

const optionalNumber = () =>
  yup
    .number()
    .transform((value, originalValue) => (originalValue === '' ? undefined : value))
    .typeError('positiveNumber');

/** Les messages sont les clés `error_...` de catalog-form.json. */
export const getCatalogFormSchema = ({
  firstDistributionDay,
  lastDistributionDay,
}: Pick<CatalogFormFieldsFragment, 'firstDistributionDay' | 'lastDistributionDay'>) =>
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
    orderStartDaysBeforeDistrib: optionalNumber().integer('orderStartPositive').min(1, 'orderStartPositive'),
    distribMinOrdersTotal: optionalNumber().min(0, 'positiveNumber'),
    catalogMinOrdersTotal: optionalNumber().min(0, 'positiveNumber'),
  });
