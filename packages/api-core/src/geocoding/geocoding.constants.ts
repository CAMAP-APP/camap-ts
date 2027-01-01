/** Per request, in milliseconds */
export const GEOCODING_TIMEOUT = 3000;

/** From 0 to 1. Right addresses in French Guiana are around 0.6: do not set it too high. */
export const IGN_MIN_SCORE = 0.5;

/** The IGN refuses less than 3 characters, and more than 200. */
export const ADDRESS_SEARCH_MIN_LENGTH = 3;
export const ADDRESS_SEARCH_MAX_LENGTH = 200;

/**
 * All visitors together, searches in the cache excluded: it only protects the providers.
 * No limit per visitor, as the ingress only sees the IP of the load balancer.
 */
export const ADDRESS_SEARCHES_PER_MINUTE = 300;

export const ADDRESS_SEARCH_CACHE_SIZE = 1000;
/** In milliseconds */
export const ADDRESS_SEARCH_CACHE_DURATION = 24 * 60 * 60 * 1000;

export const MAX_FRENCH_SUGGESTIONS = 5;
export const MAX_FOREIGN_SUGGESTIONS = 3;

/**
 * Countries where a French-speaking group may be. With more of them, « nantes » also suggests
 * a town of Canada. The form of the places has no such limit.
 */
export const SEARCHED_FOREIGN_COUNTRIES = ['BE', 'CH', 'LU', 'MC', 'AD'];
