export interface Coordinates {
  lat: number;
  lng: number;
}

export interface PostalAddress {
  address1?: string | null;
  address2?: string | null;
  zipCode: string;
  city: string;
  /** ISO 3166-1 alpha-2 code, or « - » for another country */
  country?: string | null;
}

/** Answer of a provider, whatever the provider */
export interface GeocodedAddress extends Coordinates {
  zipCode?: string;
  city?: string;
  countryCode?: string;
  /** the street with or without its number, the hamlet, or only the town */
  precision: 'street' | 'hamlet' | 'town';
  /** names of the street or of the place found */
  names: string[];
}

/** Address suggested while typing */
export interface SuggestedAddress extends Coordinates {
  label: string;
  /** name of the town, when the suggestion is a whole town */
  town?: string;
  zipCode?: string;
}

export interface GeocodingProvider {
  readonly name: string;
  supports(country: string): boolean;
  /** Best answer first. Throws when the provider does not answer. */
  search(query: string, country: string): Promise<GeocodedAddress[]>;
}

export type GeocodingResult =
  | ({ status: 'found' | 'approximate' } & Coordinates)
  /** no reliable answer, or no answer at all from the providers */
  | { status: 'notFound' | 'unavailable' };
