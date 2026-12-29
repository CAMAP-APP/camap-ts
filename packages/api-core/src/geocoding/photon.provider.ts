import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { GEOCODING_TIMEOUT } from './geocoding.constants';
import { GeocodedAddress, GeocodingProvider } from './geocoding.interfaces';
import { FRANCE, OTHER_COUNTRY } from './geocoding.utils';

interface PhotonResponse {
  features: {
    geometry: { coordinates: [number, number] };
    properties: {
      type: string;
      name?: string;
      postcode?: string;
      city?: string;
      countrycode?: string;
    };
  }[];
}

const PRECISE_TYPES = ['house', 'street'];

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
    const { data } = await axios.get<PhotonResponse>('https://photon.komoot.io/api/', {
      params: { q: query, limit: 3, lang: 'fr', countrycode },
      headers: { 'User-Agent': 'camap' },
      timeout: GEOCODING_TIMEOUT,
    });
    return data.features.map(({ geometry: { coordinates }, properties }) => ({
      lat: coordinates[1],
      lng: coordinates[0],
      zipCode: properties.postcode,
      // a town has a name, and no city
      city: properties.city ?? (properties.type === 'city' ? properties.name : undefined),
      countryCode: properties.countrycode,
      isPrecise: PRECISE_TYPES.includes(properties.type),
    }));
  }
}
