import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { GeocodingService } from '../src/geocoding/geocoding.service';
import { UserEntity } from '../src/users/models/user.entity';
import { VendorEntity } from '../src/vendors/entities/vendor.entity';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

const updateVendorMutation = `mutation(
  $vendorId: Int!, $name: String!, $email: String!, $city: String!,
  $zipCode: String!, $companyNumber: String!, $country: String
) {
  updateVendor(
    vendorId: $vendorId, name: $name, email: $email, city: $city,
    zipCode: $zipCode, companyNumber: $companyNumber, country: $country
  ) {
    id companyNumber
  }
}`;

describe('Vendor SIRET validation (e2e)', () => {
  let helper: TestContextHelper;
  let generators: DatasetGenerators;
  let vendorsRepo: Repository<VendorEntity>;
  let owner: UserEntity;
  let vendor: VendorEntity;

  beforeAll(async () => {
    helper = await initTestApp();
    generators = await helper.getGenerators();
    // never calls the real providers
    jest
      .spyOn(helper.app.get(GeocodingService), 'geocodeOrTown')
      .mockResolvedValue({ status: 'found', lat: 47.22, lng: -1.55 });
    vendorsRepo = helper.app.get<Repository<VendorEntity>>(getRepositoryToken(VendorEntity));
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  beforeEach(async () => {
    owner = await generators.genUser({ rights: [] });
    vendor = await generators.genVendor({});
    vendor.userId = owner.id;
    vendor = await vendorsRepo.save(vendor);
  });

  const updateCompanyNumber = (companyNumber: string, country = 'FR') =>
    helper.createApolloClient(owner).mutate<{
      updateVendor: { id: number; companyNumber: string };
    }>({
      mutation: updateVendorMutation,
      variables: {
        vendorId: vendor.id,
        name: 'Ferme du test',
        email: vendor.email,
        city: vendor.city,
        zipCode: vendor.zipCode,
        companyNumber,
        country,
      },
    });

  it('stores a valid SIRET without its separators', async () => {
    const { data, errors } = await updateCompanyNumber('732 829 320 00074');
    expect(errors).toBeUndefined();
    expect(data.updateVendor.companyNumber).toBe('73282932000074');
  });

  it.each(['0', '1234567890123', '73282932000075', '7328293200007A'])(
    'rejects the invalid SIRET %s of a French vendor',
    async (companyNumber) => {
      const { data, errors } = await updateCompanyNumber(companyNumber);
      expect(data).toBeUndefined();
      expect(errors?.[0]?.message).toMatch(/Invalid SIRET/);
    },
  );

  it('explains that a SIREN was given instead of a SIRET', async () => {
    const { data, errors } = await updateCompanyNumber('732 829 320');
    expect(data).toBeUndefined();
    expect(errors?.[0]?.message).toMatch(/SIREN \(9 digits\)/);
  });

  it('does not check the SIRET of a foreign vendor', async () => {
    const { data, errors } = await updateCompanyNumber('BE0123456789', 'BE');
    expect(errors).toBeUndefined();
    expect(data.updateVendor.companyNumber).toBe('BE0123456789');
  });
});
