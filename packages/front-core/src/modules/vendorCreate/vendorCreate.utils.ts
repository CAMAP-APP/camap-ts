export interface PostalAddress {
  address1: string;
  address2: string;
  zipCode: string;
  city: string;
  country: string;
}

/** « Autre pays » dans la liste des pays */
const OTHER_COUNTRY = '-';

/** Adresse sur une ligne, pour le géocodage */
export const formatPostalAddress = ({ address1, address2, zipCode, city, country }: PostalAddress): string =>
  [address1, address2, `${zipCode.trim()} ${city.trim()}`, country === OTHER_COUNTRY ? '' : country]
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .join(', ');
