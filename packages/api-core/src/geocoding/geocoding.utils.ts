import { isFrenchCountryCode } from 'camap-common';
import { GeocodedAddress, PostalAddress } from './geocoding.interfaces';

export const FRANCE = 'FR';
export const OTHER_COUNTRY = '-';

/** The overseas territories are part of France, even with their own code. */
export const normalizeCountry = (country?: string | null): string => {
  const code = country?.trim().toUpperCase() || FRANCE;
  return isFrenchCountryCode(code) ? FRANCE : code;
};

/** Whatever the spaces, the empty lines and the way France is written */
export const isSameAddress = (a: PostalAddress, b: PostalAddress): boolean =>
  normalizeCountry(a.country) === normalizeCountry(b.country) &&
  (['address1', 'address2', 'zipCode', 'city'] as const).every(
    (field) => (a[field]?.trim() || null) === (b[field]?.trim() || null),
  );

const normalizeZipCode = (zipCode: string): string => zipCode.replace(/\s/g, '').toUpperCase();

export const normalizeCity = (city: string): string =>
  city
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\bcedex\b.*$/, '')
    .replace(/\bste\b/g, 'sainte')
    .replace(/\bst\b/g, 'saint')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** 97 and 98 are followed by the number of the overseas territory */
const getArea = (zipCode: string): string => zipCode.slice(0, /^9[78]/.test(zipCode) ? 3 : 2);

const isSameCountry = (expected: string, countryCode?: string): boolean => {
  if (expected === OTHER_COUNTRY || !countryCode) return true;
  // the overseas territories have their own code
  if (expected === FRANCE) return isFrenchCountryCode(countryCode);
  return countryCode.toUpperCase() === expected;
};

/**
 * Providers always give their best guess, sometimes in another town or country:
 * no coordinates are better than wrong ones.
 */
export const isSameTown = (address: PostalAddress, result: GeocodedAddress): boolean => {
  if (!isSameCountry(normalizeCountry(address.country), result.countryCode)) return false;

  const expectedZipCode = normalizeZipCode(address.zipCode);
  const zipCode = result.zipCode ? normalizeZipCode(result.zipCode) : undefined;
  if (zipCode === expectedZipCode) return true;

  const isSameCity = !!result.city && normalizeCity(result.city) === normalizeCity(address.city);
  // Saint-Denis is in Seine-Saint-Denis and in La Réunion
  return isSameCity && (!zipCode || getArea(zipCode) === getArea(expectedZipCode));
};

/**
 * Searches to try, in order. The name of a hall or of a building often takes one of
 * the two lines of the address, and misleads the providers.
 */
export const getQueries = ({ address1, address2, zipCode, city }: PostalAddress): string[] => {
  const lines = [address1, address2].map((line) => line?.trim()).filter(Boolean);
  const town = `${zipCode.trim()} ${city.trim()}`;
  if (lines.length === 0) return [town];
  return [...new Set([lines.join(' '), ...lines])].map((line) => `${line} ${town}`);
};
