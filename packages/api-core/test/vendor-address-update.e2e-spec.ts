import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { GeocodingResult } from '../src/geocoding/geocoding.interfaces';
import { GeocodingService } from '../src/geocoding/geocoding.service';
import { UserEntity } from '../src/users/models/user.entity';
import { VendorEntity } from '../src/vendors/entities/vendor.entity';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

const UPDATE = `mutation(
  $vendorId: Int!, $name: String!, $email: String!, $address1: String, $city: String!,
  $zipCode: String!, $companyNumber: String!, $country: String, $lat: Float, $lng: Float
) {
  updateVendor(
    vendorId: $vendorId, name: $name, email: $email, address1: $address1, city: $city,
    zipCode: $zipCode, companyNumber: $companyNumber, country: $country,
    lat: $lat, lng: $lng
  ) { id name lat lng }
}`;

const ADDRESS = { address1: '1 rue du Test', zipCode: '44000', city: 'Nantes', country: 'FR' };
const NANTES = { lat: 47.22, lng: -1.55 };
const CAYENNE = { lat: 4.92, lng: -52.31 };
const MOVED = { address1: '2 rue du Port', zipCode: '97300', city: 'Cayenne' };

describe('Address of an updated vendor (e2e)', () => {
  let helper: TestContextHelper;
  let generators: DatasetGenerators;
  let vendorsRepo: Repository<VendorEntity>;
  let geocode: jest.SpyInstance<Promise<GeocodingResult>>;
  let owner: UserEntity;

  beforeAll(async () => {
    helper = await initTestApp();
    generators = await helper.getGenerators();
    vendorsRepo = helper.app.get<Repository<VendorEntity>>(getRepositoryToken(VendorEntity));
    geocode = jest.spyOn(helper.app.get(GeocodingService), 'geocodeOrTown');
    owner = await generators.genUser({ rights: [] });
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  beforeEach(() => {
    geocode.mockReset();
    geocode.mockResolvedValue({ status: 'found', ...CAYENNE });
  });

  const genVendor = async (values: Partial<VendorEntity> = {}) =>
    vendorsRepo.save(
      Object.assign(await generators.genVendor({ name: 'Ferme du test' }), {
        ...ADDRESS,
        address2: null,
        ...NANTES,
        userId: owner.id,
        ...values,
      }),
    );

  const update = ({ id, email }: VendorEntity, changes: Record<string, unknown> = {}) =>
    helper.createApolloClient(owner).mutate({
      mutation: UPDATE,
      variables: {
        vendorId: id,
        name: 'Nouveau nom',
        email,
        companyNumber: '73282932000074',
        ...ADDRESS,
        ...changes,
      },
    });

  it('moves the vendor along with its address', async () => {
    const vendor = await genVendor();
    const { errors } = await update(vendor, MOVED);
    expect(errors).toBeUndefined();
    expect(geocode).toHaveBeenCalledWith(expect.objectContaining(MOVED));
    expect(await vendorsRepo.findOne(vendor.id)).toMatchObject({ ...MOVED, ...CAYENNE });
  });

  it.each([
    ['nothing changes', {}, {}],
    ['the country was empty', { country: null }, {}],
    ['the country was in lower case', { country: 'fr' }, {}],
    ['only spaces change', {}, { city: ' Nantes ' }],
  ])('keeps the coordinates when %s', async (_, values, changes) => {
    const vendor = await genVendor(values);
    const { errors } = await update(vendor, changes);
    expect(errors).toBeUndefined();
    expect(geocode).not.toHaveBeenCalled();
    expect(await vendorsRepo.findOne(vendor.id)).toMatchObject({ name: 'Nouveau nom', ...NANTES });
  });

  it.each([
    ['notFound', 'vendorAddressNotFound'],
    ['unavailable', 'vendorAddressUnavailable'],
  ] as const)('changes nothing when the new address is %s', async (status, message) => {
    geocode.mockResolvedValue({ status });
    const vendor = await genVendor();
    const { errors } = await update(vendor, MOVED);
    expect(errors?.[0]?.message).toBe(message);
    expect(await vendorsRepo.findOne(vendor.id)).toMatchObject({
      name: 'Ferme du test',
      ...ADDRESS,
      ...NANTES,
    });
  });

  it('moves the vendor along with its address when the form sends the previous point', async () => {
    const vendor = await genVendor();
    await update(vendor, { ...MOVED, ...NANTES });
    expect(await vendorsRepo.findOne(vendor.id)).toMatchObject(CAYENNE);
  });

  it.each([
    ['the same address', {}],
    ['a new address', MOVED],
  ])('keeps a point placed by hand, with %s', async (_, address) => {
    const vendor = await genVendor();
    const point = { lat: 5, lng: -52 };
    expect((await update(vendor, { ...address, ...point })).errors).toBeUndefined();
    expect(geocode).not.toHaveBeenCalled();
    expect(await vendorsRepo.findOne(vendor.id)).toMatchObject({ ...address, ...point });
  });

  it('refuses a point out of the world', async () => {
    const { errors } = await update(await genVendor(), { lat: 91, lng: 0 });
    expect(errors?.[0]?.message).toBe('vendorCoordinatesInvalid');
  });

  it('searches the address again when the point is erased', async () => {
    const vendor = await genVendor();
    await update(vendor, { lat: null, lng: null });
    expect(await vendorsRepo.findOne(vendor.id)).toMatchObject(CAYENNE);
  });

  it('completes a vendor without coordinates, and saves it anyway when it fails', async () => {
    const vendor = await genVendor({ lat: null, lng: null });
    geocode.mockResolvedValueOnce({ status: 'notFound' });
    expect((await update(vendor)).errors).toBeUndefined();
    expect(await vendorsRepo.findOne(vendor.id)).toMatchObject({ name: 'Nouveau nom', lat: null });

    await update(vendor);
    expect(await vendorsRepo.findOne(vendor.id)).toMatchObject(CAYENNE);
  });
});
