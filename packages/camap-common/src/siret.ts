/** SIREN de La Poste : ses établissements dérogent à la clé de Luhn. */
const LA_POSTE_SIREN = "356000000";

const SIRET_SEPARATORS_REGEX = /[\s.-]/g;
const SIRET_FORMAT_REGEX = /^\d{14}$/;
const SIREN_FORMAT_REGEX = /^\d{9}$/;

/** Retire les espaces, points et tirets de saisie d'un SIRET. */
export const normalizeSiret = (siret: string): string => {
  return siret.replace(SIRET_SEPARATORS_REGEX, "");
};

const sumDigits = (digits: string): number => {
  return digits.split("").reduce((sum, digit) => sum + Number(digit), 0);
};

const computeLuhnSum = (digits: string): number => {
  return digits
    .split("")
    .reverse()
    .reduce((sum, character, index) => {
      const digit = Number(character);
      if (index % 2 === 0) return sum + digit;
      const doubled = digit * 2;
      return sum + (doubled > 9 ? doubled - 9 : doubled);
    }, 0);
};

/**
 * Vérifie un SIRET déjà normalisé : 14 chiffres et clé de Luhn
 * (somme des chiffres multiple de 5 pour les établissements de La Poste).
 */
export const isValidSiret = (siret: string): boolean => {
  if (!SIRET_FORMAT_REGEX.test(siret)) return false;
  if (siret.startsWith(LA_POSTE_SIREN)) return sumDigits(siret) % 5 === 0;
  return computeLuhnSum(siret) % 10 === 0;
};

/** Un SIREN (9 chiffres) saisi à la place du SIRET, sans le NIC de l'établissement. */
export const looksLikeSiren = (siret: string): boolean => {
  return SIREN_FORMAT_REGEX.test(siret);
};

/** Le SIRET n'est exigé et contrôlé que pour les producteurs français. */
export const isSiretRequiredForCountry = (country?: string | null): boolean => {
  return !country || country.toUpperCase() === "FR";
};
