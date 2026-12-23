import { normalizeSiret } from 'camap-common';

/** Même limite que l'API (VendorService.search) */
export const VENDOR_SEARCH_LIMIT = 30;

export const VENDOR_NAME_PARAM = 'name';

/** Une suite de chiffres (SIRET, SIREN, code postal) ne préremplit pas le nom de la nouvelle fiche. */
export const getCreateVendorUrl = (search: string): string => {
  const name = search.trim();
  if (name === '' || /^\d+$/.test(normalizeSiret(name))) return '/contract/insertVendor';
  return `/contract/insertVendor?${VENDOR_NAME_PARAM}=${encodeURIComponent(name)}`;
};

export const getNewCatalogUrl = (vendorId: number): string => `/contract/insertChoose/${vendorId}`;

export const getVendorUrl = (vendorId: number): string => `/vendor/view/${vendorId}`;
