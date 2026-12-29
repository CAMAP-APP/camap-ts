import { GroupPlaceFragment, PlaceAddressInput, PlaceInput, PlaceLocation } from '@gql';
import * as yup from 'yup';

export interface Position {
  lat: number;
  lng: number;
}

export interface PlaceFormValues {
  name: string;
  address1: string;
  address2: string;
  zipCode: string;
  city: string;
  country: string;
  position: Position | null;
  /** Adresse dont vient la position, si elle a été cherchée ; null si la position est enregistrée ou placée à la main */
  locatedAddress: string | null;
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

export const getPosition = ({ lat, lng }: { lat?: number | null; lng?: number | null }): Position | null =>
  typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : null;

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

export const toAddress = ({ address1, address2, zipCode, city, country }: PlaceFormValues): PlaceAddressInput => ({
  address1,
  address2,
  zipCode,
  city,
  country,
});

export const getAddressKey = (values: PlaceFormValues): string => JSON.stringify(toAddress(values));

/** Sans coordonnées, le serveur cherche l'adresse : c'est voulu si elle a changé depuis la recherche. */
export const toPlaceInput = (values: PlaceFormValues): PlaceInput => {
  const { name, position, locatedAddress } = values;
  const isOutdated = locatedAddress !== null && locatedAddress !== getAddressKey(values);
  const { lat, lng } = (!isOutdated && position) || { lat: null, lng: null };
  return { name, ...toAddress(values), lat, lng };
};

/** Clé du message affiché après l'enregistrement ou la recherche d'une adresse */
export const LOCATION_MESSAGES: Record<PlaceLocation, string | null> = {
  [PlaceLocation.KEPT]: null,
  [PlaceLocation.FOUND]: 'locationFound',
  [PlaceLocation.APPROXIMATE]: 'locationApproximate',
  [PlaceLocation.NOT_FOUND]: 'locationNotFound',
  [PlaceLocation.UNAVAILABLE]: 'locationUnavailable',
};

export const isLocationReliable = (location: PlaceLocation): boolean =>
  location === PlaceLocation.KEPT || location === PlaceLocation.FOUND;
