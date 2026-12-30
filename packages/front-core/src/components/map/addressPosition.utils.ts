import { PlaceAddressInput, PlaceLocation } from '@gql';

export interface Position {
  lat: number;
  lng: number;
}

/** Champs d'un formulaire dont l'adresse est placée sur une carte */
export interface AddressPositionValues {
  address1: string;
  address2: string;
  zipCode: string;
  city: string;
  country: string;
  position: Position | null;
  /** Adresse dont vient la position, si elle a été cherchée ; null si la position est enregistrée ou placée à la main */
  locatedAddress: string | null;
}

export const getPosition = ({ lat, lng }: { lat?: number | null; lng?: number | null }): Position | null =>
  typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : null;

export const toAddress = ({
  address1,
  address2,
  zipCode,
  city,
  country,
}: AddressPositionValues): PlaceAddressInput => ({ address1, address2, zipCode, city, country });

export const getAddressKey = (values: AddressPositionValues): string => JSON.stringify(toAddress(values));

/** Sans coordonnées, le serveur cherche l'adresse : c'est voulu si elle a changé depuis la recherche. */
export const getCoordinatesToSave = (
  values: AddressPositionValues,
): Position | { lat: null; lng: null } => {
  const { position, locatedAddress } = values;
  const isOutdated = locatedAddress !== null && locatedAddress !== getAddressKey(values);
  return (!isOutdated && position) || { lat: null, lng: null };
};

/** Clé (address-position.json) du message affiché après la recherche d'une adresse */
export const LOCATION_MESSAGES: Record<PlaceLocation, string | null> = {
  [PlaceLocation.KEPT]: null,
  [PlaceLocation.FOUND]: 'locationFound',
  [PlaceLocation.APPROXIMATE]: 'locationApproximate',
  [PlaceLocation.NOT_FOUND]: 'locationNotFound',
  [PlaceLocation.UNAVAILABLE]: 'locationUnavailable',
};

export const isLocationReliable = (location: PlaceLocation): boolean =>
  location === PlaceLocation.KEPT || location === PlaceLocation.FOUND;
