import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { isFrenchCountryCode } from 'camap-common';
import { GEOCODING_TIMEOUT } from './geocoding.constants';
import { GeocodedAddress, GeocodingProvider, SuggestedAddress } from './geocoding.interfaces';
import { FRANCE, OTHER_COUNTRY } from './geocoding.utils';

interface PhotonResponse {
  features: {
    geometry: { coordinates: [number, number] };
    properties: {
      type: string;
      osm_key?: string;
      name?: string;
      housenumber?: string;
      street?: string;
      postcode?: string;
      city?: string;
      country?: string;
      countrycode?: string;
    };
  }[];
}

type PhotonFeature = PhotonResponse['features'][number];

const PRECISE_TYPES = ['house', 'street'];

/** Without the counties, states and countries */
const SUGGESTED_LAYERS = ['city', 'district', 'locality', 'street', 'house', 'other'];

const joinWords = (...words: (string | undefined)[]): string => words.filter(Boolean).join(' ');

const getLabel = ({
  type,
  osm_key: key,
  name,
  housenumber,
  street,
  postcode,
  city,
}: PhotonFeature['properties']): string | null => {
  switch (type) {
    case 'city':
      return name ? joinWords(name, postcode && `(${postcode})`) : null;
    case 'house':
      // the others are shops, stations, monuments…
      return housenumber && street
        ? `${housenumber} ${street}, ${joinWords(postcode, city)}`
        : null;
    case 'other':
      // a zip code, among parks, rivers…
      return key === 'place' && name && city && /^\d+$/.test(name) ? `${name} ${city}` : null;
    default:
      return name && city ? `${name}, ${joinWords(postcode, city)}` : null;
  }
};

/** Photon (OpenStreetMap): the other countries, and what the IGN does not know */
@Injectable()
export class PhotonProvider implements GeocodingProvider {
  readonly name = 'Photon';

  supports(): boolean {
    return true;
  }

  async search(query: string, country: string): Promise<GeocodedAddress[]> {
    // the overseas territories may have their own code: the country is checked on the answer
    const countrycode = [FRANCE, OTHER_COUNTRY].includes(country) ? undefined : country;
    const features = await this.fetchFeatures({ q: query, limit: 3, countrycode });
    return features.map(({ geometry: { coordinates }, properties }) => ({
      lat: coordinates[1],
      lng: coordinates[0],
      zipCode: properties.postcode,
      // a town has a name, and no city
      city: properties.city ?? (properties.type === 'city' ? properties.name : undefined),
      countryCode: properties.countrycode,
      isPrecise: PRECISE_TYPES.includes(properties.type),
      names: [properties.street, properties.name].filter((name): name is string => !!name),
    }));
  }

  /** While typing: the last word may be incomplete. */
  async suggest(query: string, countries: string[]): Promise<SuggestedAddress[]> {
    const features = await this.fetchFeatures({
      q: query,
      limit: 8,
      countrycode: countries,
      layer: SUGGESTED_LAYERS,
    });
    return features.flatMap(({ geometry: { coordinates }, properties }) => {
      const label = getLabel(properties);
      if (!label) return [];
      const { type, name, city, postcode, country, countrycode } = properties;
      return [
        {
          label: country && !(countrycode && isFrenchCountryCode(countrycode)) ? `${label}, ${country}` : label,
          lat: coordinates[1],
          lng: coordinates[0],
          town: { city: name, other: city }[type],
          zipCode: type === 'other' ? name : postcode,
        },
      ];
    });
  }

  private async fetchFeatures(
    params: Record<string, string | number | string[] | undefined>,
  ): Promise<PhotonFeature[]> {
    const { data } = await axios.get<PhotonResponse>('https://photon.komoot.io/api/', {
      params: { ...params, lang: 'fr' },
      // lists as repeated parameters: countrycode=BE&countrycode=CH
      paramsSerializer: { indexes: null },
      headers: { 'User-Agent': 'camap' },
      timeout: GEOCODING_TIMEOUT,
    });
    return data.features;
  }
}
