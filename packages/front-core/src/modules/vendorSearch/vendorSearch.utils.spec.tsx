import { getCreateVendorUrl } from './vendorSearch.utils';

describe('getCreateVendorUrl', () => {
  it.each([
    ['Le miel & co', '/contract/insertVendor?name=Le%20miel%20%26%20co'],
    ['732 829 320 00074', '/contract/insertVendor'],
    ['44140', '/contract/insertVendor'],
    ['  ', '/contract/insertVendor'],
  ])('%s', (search, expected) => {
    expect(getCreateVendorUrl(search)).toBe(expected);
  });
});
