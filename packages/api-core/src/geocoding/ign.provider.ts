import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { GeocodedAddress, GeocodingProvider } from './geocoding.interfaces';
import { GEOCODING_TIMEOUT, IGN_MIN_SCORE } from './geocoding.constants';
import { FRANCE } from './geocoding.utils';

interface IgnResponse {
  features: {
    geometry: { coordinates: [number, number] };
    properties: { score: number; type: string; postcode?: string; city?: string };
  }[];
}

/** Géoplateforme of the IGN: France, overseas departments included */
@Injectable()
export class IgnProvider implements GeocodingProvider {
  readonly name = 'IGN';

  supports(country: string): boolean {
    return country === FRANCE;
  }

  async search(query: string): Promise<GeocodedAddress[]> {
    const { data } = await axios.get<IgnResponse>('https://data.geopf.fr/geocodage/search', {
      params: { q: query, limit: 3 },
      timeout: GEOCODING_TIMEOUT,
    });
    return data.features
      .filter(({ properties }) => properties.score >= IGN_MIN_SCORE)
      .map(({ geometry: { coordinates }, properties }) => ({
        lat: coordinates[1],
        lng: coordinates[0],
        zipCode: properties.postcode,
        city: properties.city,
        isPrecise: properties.type !== 'municipality',
      }));
  }
}
