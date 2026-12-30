import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { GeocodedAddress, GeocodingProvider, SuggestedAddress } from './geocoding.interfaces';
import { GEOCODING_TIMEOUT, IGN_MIN_SCORE } from './geocoding.constants';
import { FRANCE } from './geocoding.utils';

interface IgnResponse {
  features: {
    geometry: { coordinates: [number, number] };
    properties: {
      label: string;
      /** with the house number */
      name: string;
      score: number;
      type: string;
      postcode?: string;
      city?: string;
    };
  }[];
}

const TOWN = 'municipality';

/** Géoplateforme of the IGN: France, overseas departments included */
@Injectable()
export class IgnProvider implements GeocodingProvider {
  readonly name = 'IGN';

  supports(country: string): boolean {
    return country === FRANCE;
  }

  async search(query: string): Promise<GeocodedAddress[]> {
    const features = await this.fetchFeatures({ q: query, limit: 3 });
    return features.map(({ geometry: { coordinates }, properties }) => ({
      lat: coordinates[1],
      lng: coordinates[0],
      zipCode: properties.postcode,
      city: properties.city,
      precision: properties.type === TOWN ? 'town' : 'street',
      names: [properties.name],
    }));
  }

  /** While typing: the last word may be incomplete. */
  async suggest(query: string, type?: typeof TOWN): Promise<SuggestedAddress[]> {
    const features = await this.fetchFeatures({ q: query, limit: 5, autocomplete: 1, type });
    return features.map(({ geometry: { coordinates }, properties }) => {
      const { label, city, postcode } = properties;
      const isTown = properties.type === TOWN;
      return {
        // several towns have the same name
        label: isTown && postcode ? `${label} (${postcode})` : label,
        lat: coordinates[1],
        lng: coordinates[0],
        town: isTown ? city : undefined,
        zipCode: postcode,
      };
    });
  }

  private async fetchFeatures(
    params: Record<string, string | number | undefined>,
  ): Promise<IgnResponse['features']> {
    const { data } = await axios.get<IgnResponse>('https://data.geopf.fr/geocodage/search', {
      params,
      timeout: GEOCODING_TIMEOUT,
    });
    return data.features.filter(({ properties }) => properties.score >= IGN_MIN_SCORE);
  }
}
