import { Injectable, Logger } from '@nestjs/common';
import {
  GeocodedAddress,
  GeocodingProvider,
  GeocodingResult,
  PostalAddress,
} from './geocoding.interfaces';
import { getQueries, isSameStreet, isSameTown, normalizeCountry } from './geocoding.utils';
import { IgnProvider } from './ign.provider';
import { PhotonProvider } from './photon.provider';

/** Finds the coordinates of a postal address. The only place that knows the providers. */
@Injectable()
export class GeocodingService {
  private readonly logger = new Logger(GeocodingService.name);
  private readonly providers: GeocodingProvider[];

  constructor(ign: IgnProvider, photon: PhotonProvider) {
    this.providers = [ign, photon];
  }

  /** Never throws: an address that cannot be located must not prevent from saving it. */
  async geocode(address: PostalAddress): Promise<GeocodingResult> {
    const country = normalizeCountry(address.country);
    let approximate: GeocodedAddress | undefined;
    let hasAnswer = false;

    for (const provider of this.providers.filter((p) => p.supports(country))) {
      try {
        for (const query of getQueries(address)) {
          const results = (await provider.search(query, country)).filter((result) =>
            isSameTown(address, result),
          );
          hasAnswer = true;
          const precise = results.find((result) => result.isPrecise && isSameStreet(address, result));
          if (precise) return { status: 'found', lat: precise.lat, lng: precise.lng };
          approximate = approximate ?? results.find(({ isPrecise }) => !isPrecise);
        }
      } catch (error) {
        // without the address, which is in the request of the axios error
        this.logger.warn(
          `${provider.name} does not answer: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    if (approximate) return { status: 'approximate', lat: approximate.lat, lng: approximate.lng };
    return { status: hasAnswer ? 'notFound' : 'unavailable' };
  }

  /** Falls back on the town: a hamlet or the name of a farm is often unknown to the providers. */
  async geocodeOrTown(address: PostalAddress): Promise<GeocodingResult> {
    const result = await this.geocode(address);
    if (result.status !== 'notFound') return result;
    return this.geocode({ ...address, address1: null, address2: null });
  }
}
