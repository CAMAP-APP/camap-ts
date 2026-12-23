import { formatPostalAddress } from './vendorCreate.utils';

describe('formatPostalAddress', () => {
  const address = { address1: '1 rue du Test', address2: '', zipCode: '44140', city: 'Montbert', country: 'FR' };

  it('skips the empty parts', () => {
    expect(formatPostalAddress(address)).toBe('1 rue du Test, 44140 Montbert, FR');
  });

  it('does not send the « other » country', () => {
    expect(formatPostalAddress({ ...address, address1: ' ', country: '-' })).toBe('44140 Montbert');
  });
});
