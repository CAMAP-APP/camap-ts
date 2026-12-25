import { looksLikeSiren, normalizeSiret } from 'camap-common';

/** Mots trop fréquents dans les noms de fermes pour aider à trouver un producteur */
const STOP_WORDS = new Set([
  'au', 'aux', 'de', 'des', 'du', 'en', 'et', 'la', 'le', 'les', 'qui', 'sur',
  'earl', 'ferme', 'gaec', 'jardin', 'jardins', 'scea',
]);

const WORD_SEPARATORS_REGEX = /[^\p{L}\p{N}]+/u;
const SIRET_FORMAT_REGEX = /^\d{14}$/;

/**
 * Découpe une recherche en mots significatifs, sans doublon.
 * Les lettres isolées sont ignorées : elles se trouvent dans presque toutes les fiches.
 * Une recherche faite uniquement de tels mots (« la ferme ») les garde.
 */
export const getSearchWords = (search: string): string[] => {
  const words = [
    ...new Set(search.toLowerCase().split(WORD_SEPARATORS_REGEX).filter((word) => word !== '')),
  ];
  const significantWords = words.filter((word) => word.length > 1 && !STOP_WORDS.has(word));
  return significantWords.length > 0 ? significantWords : words;
};

/** SIREN ou SIRET sans séparateurs si la recherche en est un, sinon null */
export const getSearchedCompanyNumber = (search: string): string | null => {
  const companyNumber = normalizeSiret(search);
  if (looksLikeSiren(companyNumber) || SIRET_FORMAT_REGEX.test(companyNumber)) return companyNumber;
  return null;
};

/** Neutralise les caractères spéciaux de LIKE */
export const escapeLike = (value: string): string => value.replace(/[\\%_]/g, '\\$&');
