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

/** Texte saisi, avec une virgule ou un point ; null si le champ est vide */
export const parseCoordinate = (value: string): number | null => {
  const text = value.trim().replace(',', '.');
  return text === '' ? null : Number(text);
};

const coordinateSchema = (otherField: 'lat' | 'lng', max: number, invalidMessage: string) =>
  yup.string().test('coordinate', invalidMessage, function (value?: string | null) {
    const coordinate = parseCoordinate(value ?? '');
    if (coordinate === null) {
      const isAlone = parseCoordinate(this.parent[otherField] ?? '') !== null;
      return isAlone ? this.createError({ message: 'coordinatesIncomplete' }) : true;
    }
    return Math.abs(coordinate) <= max;
  });

/** Point sur la carte : les deux coordonnées, ou aucune */
export const vendorPositionSchema = {
  lat: coordinateSchema('lng', 90, 'invalidLatitude'),
  lng: coordinateSchema('lat', 180, 'invalidLongitude'),
};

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
  desc: yup.string().max(1000, 'descriptionTooLong'),
  linkText: yup.string(),
};
