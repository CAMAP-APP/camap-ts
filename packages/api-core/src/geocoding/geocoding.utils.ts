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

const normalizeName = (name: string): string =>
  name
    .replace(/œ/gi, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\bste\b/g, 'sainte')
    .replace(/\bst\b/g, 'saint')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const normalizeCity = (city: string): string =>
  normalizeName(city.replace(/\bcedex\b.*$/i, ''));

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

const ARTICLES = new Set('a au aux d de des du en et l la le les sur'.split(' '));
const STREET_TYPES = new Set(
  (
    'allee av ave avenue bd bld boulevard ch chemin cours imp impasse passage pl place quai ' +
    'r route rte rue ruelle sq square'
  ).split(' '),
);

/** One letter added, removed or replaced */
const isOneLetterApart = (a: string, b: string): boolean => {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (long.length - short.length > 1) return false;
  let start = 0;
  while (start < short.length && short[start] === long[start]) start += 1;
  return short.slice(short.length === long.length ? start + 1 : start) === long.slice(start + 1);
};

/** A short word with another letter is another word: « Cure » and « Cube » */
const MIN_LENGTH_WITH_TYPO = 5;

const isSameWord = (a: string, b: string): boolean =>
  a === b || (Math.min(a.length, b.length) >= MIN_LENGTH_WITH_TYPO && isOneLetterApart(a, b));

const MAX_ABBREVIATION_LENGTH = 4;

/** « Gal » for « Général », « J » for « Jean » */
const isAbbreviation = (short: string, long: string): boolean =>
  short.length <= MAX_ABBREVIATION_LENGTH && new RegExp(`^${[...short].join('.*')}`).test(long);

/** « rue du 8 mai 1945 » is also « rue du 8 mai »: the numbers are left out */
const getWords = (name: string): string[] =>
  normalizeName(name)
    .split(' ')
    .filter((word) => word && !ARTICLES.has(word) && !/^\d+[a-z]?$/.test(word));

/** « Petite » in « La Petite Lande », nothing in « rue de la Lande » */
const getQualifier = (words: string[], index: number): string | undefined =>
  STREET_TYPES.has(words[index - 1]) ? undefined : words[index - 1];

const hasStreet = (lineWords: string[], words: string[]): boolean => {
  const nameIndex = words.length - 1;
  // « Grande Rue », « rue du Passage »: every word counts
  if (STREET_TYPES.has(words[nameIndex])) return words.every((word) => lineWords.includes(word));

  const qualifier = getQualifier(words, nameIndex);
  return lineWords.some((lineWord, index) => {
    if (!isSameWord(lineWord, words[nameIndex])) return false;
    const lineQualifier = getQualifier(lineWords, index);
    if (!qualifier || !lineQualifier) return true;
    return (
      isAbbreviation(lineQualifier, qualifier) ||
      isAbbreviation(qualifier, lineQualifier) ||
      lineWords.some((word) => isSameWord(word, qualifier)) ||
      words.some((word) => isSameWord(word, lineQualifier))
    );
  });
};

/**
 * When a street is unknown, providers answer with another one of the town: « rue de la Cure » for
 * « rue de Cuba ». The last word of its name must be in the address, and the word before must not
 * contradict it. The others are often missing.
 */
export const isSameStreet = (
  { address1, address2 }: PostalAddress,
  { names }: GeocodedAddress,
): boolean => {
  const lineWords = getWords([address1, address2].filter(Boolean).join(' '));
  return names.map(getWords).some((words) => words.length > 0 && hasStreet(lineWords, words));
};

/** « Lieu-dit Bel Air », « Ferme de Bel Air », « 4 bis Bel Air » */
const HAMLET_PREFIXES = new Set('bis ter ld dit lieudit ferme hameau village'.split(' '));

/**
 * The whole name of the hamlet must be in a line: « La Lande » is not « La Petite Lande », and
 * « rue de la Lande » may be anywhere in the town.
 */
export const isSameHamlet = (
  { address1, address2 }: PostalAddress,
  { names }: Pick<GeocodedAddress, 'names'>,
): boolean => {
  const lines = [address1, address2].map((line) => getWords(line ?? ''));
  return names.map(getWords).some(
    (words) =>
      words.length > 0 &&
      lines.some((line) =>
        line.some((_, start) => {
          const previous = line[start - 1];
          const next = line[start + words.length];
          return (
            words.every((word, index) => isSameWord(line[start + index] ?? '', word)) &&
            (!previous || HAMLET_PREFIXES.has(previous)) &&
            (!next || STREET_TYPES.has(next))
          );
        }),
      ),
  );
};

/** The street or the hamlet of the address, as opposed to its town */
export const isSamePlace = (address: PostalAddress, result: GeocodedAddress): boolean =>
  (result.precision === 'street' && isSameStreet(address, result)) ||
  (result.precision === 'hamlet' && isSameHamlet(address, result));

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
