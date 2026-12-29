import { AddressSearchService } from '../src/geocoding/address-search.service';
import { describeAccess, EVERYONE } from './access';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

const SEARCH_ADDRESSES = `query($search: String!) {
  searchAddresses(search: $search) { label lat lng }
}`;
const CAYENNE = { label: 'Cayenne (97300)', lat: 4.9224, lng: -52.3135 };

describe('Search of addresses (e2e)', () => {
  let helper: TestContextHelper;

  beforeAll(async () => {
    helper = await initTestApp();
    // never calls the real providers
    jest
      .spyOn(helper.app.get(AddressSearchService), 'search')
      .mockResolvedValue([{ ...CAYENNE, town: 'Cayenne', zipCode: '97300' }]);
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  // the map of the groups is public
  describeAccess('searchAddresses', () => helper, {
    query: SEARCH_ADDRESSES,
    variables: () => ({ search: 'cayenne' }),
    allowed: EVERYONE,
  });

  it('returns the label and the coordinates', async () => {
    const { data } = await helper
      .createApolloClient()
      .query({ query: SEARCH_ADDRESSES, variables: { search: 'cayenne' } });
    expect(data.searchAddresses).toEqual([expect.objectContaining(CAYENNE)]);
  });
});
