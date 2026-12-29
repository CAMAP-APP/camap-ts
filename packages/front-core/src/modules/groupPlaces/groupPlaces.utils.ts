import {
  AddressPositionValues,
  getCoordinatesToSave,
  getPosition,
  toAddress,
} from '@components/map/addressPosition.utils';
import { GroupPlaceFragment, PlaceInput } from '@gql';
import * as yup from 'yup';

export interface PlaceFormValues extends AddressPositionValues {
  name: string;
}

/** Longueurs des colonnes de la table Place */
export const PLACE_MAX_LENGTHS = { name: 64, address1: 64, address2: 64, zipCode: 32, city: 64 } as const;

/** « - » : autre pays */
const COUNTRIES = ['FR', 'BE', 'CH', 'LU', 'MC', 'AD', 'DE', 'ES', 'IT', 'CA', '-'];

/** Garde le pays enregistré s'il n'est pas dans la liste, pour ne pas l'effacer. */
export const getCountries = (currentCountry?: string | null): string[] =>
  !currentCountry || COUNTRIES.includes(currentCountry) ? COUNTRIES : [...COUNTRIES, currentCountry];

/** Les messages sont des clés de group-places.json */
export const placeSchema = yup.object({
  name: yup.string().trim().required('nameRequired'),
  address1: yup.string(),
  address2: yup.string(),
  zipCode: yup.string().trim().required('zipCodeRequired'),
  city: yup.string().trim().required('cityRequired'),
  country: yup.string().required(),
});

export const toFormValues = (place?: GroupPlaceFragment): PlaceFormValues => ({
  name: place?.name ?? '',
  address1: place?.address1 ?? '',
  address2: place?.address2 ?? '',
  zipCode: place?.zipCode ?? '',
  city: place?.city ?? '',
  country: place?.country || 'FR',
  position: place ? getPosition(place) : null,
  locatedAddress: null,
});

export const toPlaceInput = (values: PlaceFormValues): PlaceInput => ({
  name: values.name,
  ...toAddress(values),
  ...getCoordinatesToSave(values),
});
