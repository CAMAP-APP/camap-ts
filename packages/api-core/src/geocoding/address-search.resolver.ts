import { Args, Query, Resolver } from '@nestjs/graphql';
import { AddressSearchService } from './address-search.service';
import { AddressSuggestion } from './address-suggestion.type';

@Resolver(() => AddressSuggestion)
export class AddressSearchResolver {
  constructor(private readonly addressSearchService: AddressSearchService) {}

  /** Open to everyone, as the map of the groups which uses it */
  @Query(() => [AddressSuggestion])
  async searchAddresses(
    @Args({ name: 'search', type: () => String }) search: string,
  ): Promise<AddressSuggestion[]> {
    return this.addressSearchService.search(search);
  }
}
