import {
  AddressPositionValues,
  getCoordinatesToSave,
  getPosition,
} from '@components/map/addressPosition.utils';
import { VendorQuery } from '@gql';
import { isSiretRequiredForCountry, isValidSiret, looksLikeSiren, normalizeSiret } from 'camap-common';
import * as yup from 'yup';

/** Longueurs des colonnes de la table Vendor */
export const VENDOR_MAX_LENGTHS = {
  name: 128,
  peopleName: 128,
  email: 128,
  phone: 19,
  address1: 64,
  address2: 64,
  zipCode: 32,
  city: 25,
  companyNumber: 64,
  linkText: 256,
  linkUrl: 249,
} as const;

/** Même liste que camap-hx (db.Place.getCountries) ; « - » = autre pays. */
const COUNTRY_CODES = ['FR', 'BE', 'ES', 'IT', 'DE', 'CH', 'CA', '-'];

/** Garde le pays actuel du producteur s'il n'est pas dans la liste, pour ne pas l'effacer. */
export const getCountryOptions = (currentCountry?: string | null): string[] => {
  if (!currentCountry || COUNTRY_CODES.includes(currentCountry)) return COUNTRY_CODES;
  return [...COUNTRY_CODES, currentCountry];
};

/** Champs communs à la création et à la modification */
export interface VendorFormValues extends AddressPositionValues {
  name: string;
  peopleName: string;
  email: string;
  showEmail: boolean;
  phone: string;
  showPhone: boolean;
  companyNumber: string;
  profession: number | null;
  production2: number | null;
  production3: number | null;
  longDesc: string;
  linkText: string;
  linkUrl: string;
}

export const toVendorFormValues = (vendor?: VendorQuery['vendor']): VendorFormValues => ({
  name: vendor?.name ?? '',
  peopleName: vendor?.peopleName ?? '',
  email: vendor?.email ?? '',
  showEmail: vendor?.showEmail ?? true,
  phone: vendor?.phone ?? '',
  showPhone: vendor?.showPhone ?? true,
  address1: vendor?.address1 ?? '',
  address2: vendor?.address2 ?? '',
  zipCode: vendor?.zipCode ?? '',
  city: vendor?.city ?? '',
  country: vendor?.country || 'FR',
  position: vendor ? getPosition(vendor) : null,
  locatedAddress: null,
  companyNumber: vendor?.companyNumber ?? '',
  profession: vendor?.profession ?? null,
  production2: vendor?.production2 ?? null,
  production3: vendor?.production3 ?? null,
  longDesc: vendor?.longDesc ?? '',
  linkText: vendor?.linkText ?? '',
  linkUrl: vendor?.linkUrl ?? '',
});

/** Valeurs envoyées au serveur, sans les champs propres à la carte */
export const toVendorInput = <T extends VendorFormValues>({ position, locatedAddress, ...fields }: T) => ({
  ...fields,
  ...getCoordinatesToSave({ ...fields, position, locatedAddress }),
});

/** Règles communes à la création et à la modification ; les messages sont des clés de vendorDashboard.json. */
export const vendorBaseSchema = {
  name: yup.string().trim().required('nameRequired'),
  peopleName: yup.string(),
  email: yup.string().trim().email('invalidEmail').required('emailRequired'),
  showEmail: yup.boolean(),
  phone: yup.string(),
  showPhone: yup.boolean(),
  address1: yup.string(),
  address2: yup.string(),
  zipCode: yup.string().trim().required('zipCodeRequired'),
  city: yup.string().trim().required('cityRequired'),
  country: yup.string(),
  companyNumber: yup
    .string()
    .required('companyNumberRequired')
    .test('siret', 'invalidCompanyNumber', function (value?: string | null) {
      if (!value || !isSiretRequiredForCountry(this.parent.country)) return true;
      const siret = normalizeSiret(value);
      if (isValidSiret(siret)) return true;
      if (looksLikeSiren(siret)) return this.createError({ message: 'sirenInsteadOfSiret' });
      return false;
    }),
  profession: yup.number().nullable(),
  production2: yup.number().nullable(),
  production3: yup.number().nullable(),
  longDesc: yup.string(),
  linkText: yup.string(),
  /** « http:// » est ajouté par le serveur s'il manque */
  linkUrl: yup.string(),
};

export const professionRequiredSchema = {
  profession: yup.number().nullable().required('professionRequired'),
};
