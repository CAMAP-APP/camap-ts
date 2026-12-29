import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ADDRESS_SEARCH_CACHE_DURATION,
  ADDRESS_SEARCH_CACHE_SIZE,
  ADDRESS_SEARCH_MAX_LENGTH,
  ADDRESS_SEARCH_MIN_LENGTH,
  ADDRESS_SEARCHES_PER_MINUTE,
  MAX_FOREIGN_SUGGESTIONS,
  MAX_FRENCH_SUGGESTIONS,
  SEARCHED_FOREIGN_COUNTRIES,
} from './geocoding.constants';
import { SuggestedAddress } from './geocoding.interfaces';
import { FRANCE, normalizeCity } from './geocoding.utils';
import { IgnProvider } from './ign.provider';
import { PhotonProvider } from './photon.provider';
import { RateLimiter } from './rate-limiter';

interface Answer {
  suggestions: SuggestedAddress[];
  hasFailed: boolean;
}

/** The town that was typed, then the towns that start with it, then the rest */
const getRank = (search: string, { town, zipCode }: SuggestedAddress): number => {
  if (!town) return 2;
  const typedTown = normalizeCity(search);
  const name = normalizeCity(town);
  if (name === typedTown || zipCode === search) return 0;
  return name.startsWith(typedTown) ? 1 : 2;
};

const sortByRank = (search: string, suggestions: SuggestedAddress[]): SuggestedAddress[] =>
  [...suggestions].sort((a, b) => getRank(search, a) - getRank(search, b));

/** Keeps the first suggestion of each label */
const removeDuplicates = (suggestions: SuggestedAddress[]): SuggestedAddress[] => {
  const labels = new Set<string>();
  return suggestions.filter(({ label }) => {
    if (labels.has(label)) return false;
    labels.add(label);
    return true;
  });
};

/** Suggests addresses while a visitor types: open to everyone, hence the cache and the limit. */
@Injectable()
export class AddressSearchService {
  private readonly logger = new Logger(AddressSearchService.name);
  private readonly cache = new Map<string, { expiresAt: number; suggestions: SuggestedAddress[] }>();
  private readonly rateLimiter = new RateLimiter(ADDRESS_SEARCHES_PER_MINUTE, 60 * 1000);

  constructor(private readonly ign: IgnProvider, private readonly photon: PhotonProvider) {}

  async search(text: string): Promise<SuggestedAddress[]> {
    // the IGN refuses a search that starts with something else than a letter or a digit
    const search = text
      .replace(/^[^\p{L}\p{N}]+/u, '')
      // the IGN hardly finds « st denis »
      .replace(/(?<!\p{L})st(e?)(?=[\s-])/giu, 'saint$1')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, ADDRESS_SEARCH_MAX_LENGTH);
    if (search.length < ADDRESS_SEARCH_MIN_LENGTH) return [];

    const key = search.toLowerCase();
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.suggestions;

    if (!this.rateLimiter.tryAcquire()) {
      throw new HttpException('tooManyAddressSearches', HttpStatus.TOO_MANY_REQUESTS);
    }

    const [french, foreign] = await Promise.all([
      this.searchInFrance(search),
      this.ask(this.photon.name, () => this.photon.suggest(search, SEARCHED_FOREIGN_COUNTRIES)),
    ]);
    const suggestions = sortByRank(search, [
      ...sortByRank(search, french.suggestions).slice(0, MAX_FRENCH_SUGGESTIONS),
      ...sortByRank(search, foreign.suggestions).slice(0, MAX_FOREIGN_SUGGESTIONS),
    ]);

    if (!french.hasFailed && !foreign.hasFailed) this.addToCache(key, suggestions);
    else if (suggestions.length === 0) {
      throw new ServiceUnavailableException('addressSearchUnavailable');
    }
    return suggestions;
  }

  /** The streets often hide the towns in the answers of the IGN: they are also searched apart. */
  private async searchInFrance(search: string): Promise<Answer> {
    const answers = await Promise.all([
      this.ask(this.ign.name, () => this.ign.suggest(search)),
      this.ask(this.ign.name, () => this.ign.suggest(search, 'municipality')),
    ]);
    const suggestions = removeDuplicates(answers.flatMap((answer) => answer.suggestions));
    const hasFailed = answers.some((answer) => answer.hasFailed);
    if (suggestions.length > 0) return { suggestions, hasFailed };

    const answer = await this.ask(this.photon.name, () => this.photon.suggest(search, [FRANCE]));
    return { suggestions: answer.suggestions, hasFailed: hasFailed || answer.hasFailed };
  }

  private async ask(
    provider: string,
    suggest: () => Promise<SuggestedAddress[]>,
  ): Promise<Answer> {
    try {
      return { suggestions: removeDuplicates(await suggest()), hasFailed: false };
    } catch (error) {
      // without the search, which is in the request of the axios error
      this.logger.warn(
        `${provider} does not answer: ${error instanceof Error ? error.message : String(error)}`,
      );
      return { suggestions: [], hasFailed: true };
    }
  }

  private addToCache(key: string, suggestions: SuggestedAddress[]): void {
    this.cache.delete(key);
    this.cache.set(key, { suggestions, expiresAt: Date.now() + ADDRESS_SEARCH_CACHE_DURATION });
    // a Map keeps the order of insertion: the oldest one goes first
    if (this.cache.size > ADDRESS_SEARCH_CACHE_SIZE) {
      this.cache.delete(this.cache.keys().next().value);
    }
  }
}
