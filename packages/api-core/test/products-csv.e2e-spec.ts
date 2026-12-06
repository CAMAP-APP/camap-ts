import { getRepositoryToken } from '@nestjs/typeorm';
import { gql } from 'apollo-server-core';
import { Unit } from 'camap-common';
import { Repository } from 'typeorm';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { FilesService } from '../src/files/file.service';
import { UserRight } from '../src/groups/services/user-groups.service';
import { ProductEntity } from '../src/vendors/entities/product.entity';
import {
  closeTestApp,
  createApolloClient,
  initTestApp,
  TestContextHelper,
} from './utils';

const CATALOG_PRODUCTS_FOR_EXPORT = gql`
  query catalogProductsForExport($catalogId: Int!) {
    catalogProductsForExport(catalogId: $catalogId) {
      name
      price
      desc
      unitType
      active
      imagePath
    }
  }
`;

const IMPORT_CATALOG_PRODUCTS = gql`
  mutation importCatalogProducts($catalogId: Int!, $products: [ProductImportInput!]!) {
    importCatalogProducts(catalogId: $catalogId, products: $products) {
      importedCount
      warnings {
        index
        code
      }
    }
  }
`;

const productInput = (name: string, imageUrl: string | null = null) => ({
  name,
  price: 2.5,
  ref: null,
  desc: 'Ligne 1\nLigne "2"',
  vat: 5.5,
  qt: 1,
  unitType: Unit.Kilogram,
  organic: true,
  bulk: false,
  variablePrice: false,
  active: true,
  imageUrl,
});

describe('Products CSV import / export (e2e)', () => {
  let testHelper: TestContextHelper;
  let generators: DatasetGenerators;
  let productsRepo: Repository<ProductEntity>;
  let filesService: FilesService;

  const genCatalogWithAdmin = async () => {
    const user = await generators.genUser({});
    const group = await generators.genGroup({ name: 'AMAP CSV' });
    const vendor = await generators.genVendor({ name: 'Ferme CSV', zipCode: '44000', city: 'Nantes' });
    const catalog = await generators.genCatalog({
      name: 'Catalogue CSV',
      groupIdOrdEntity: group,
      vendorIdOrdEntity: vendor,
    });
    await generators.genUserGroup({
      userIdOrEntity: user,
      groupIdOrEntity: group,
      rights: [{ right: UserRight.catalogAdmin, params: [catalog.id.toString()] }],
    });
    return { user, catalog };
  };

  beforeAll(async () => {
    testHelper = await initTestApp();
    productsRepo = testHelper.moduleFixture.get<Repository<ProductEntity>>(
      getRepositoryToken(ProductEntity),
    );
    filesService = testHelper.moduleFixture.get<FilesService>(FilesService);
    generators = await testHelper.getGenerators();
  });

  afterAll(async () => {
    await closeTestApp(testHelper);
  });

  it('exports the raw products of a catalog with their image path', async () => {
    const { user, catalog } = await genCatalogWithAdmin();
    const image = await filesService.createFromBytes(Buffer.from('fake image'), 'pommes.png');
    const product = await generators.genProduct({
      name: 'Pommes',
      qt: 1,
      unitType: Unit.Kilogram,
      price: 3,
      catalogIdOrEntity: catalog,
    });
    await productsRepo.update(product.id, { imageId: image.id, desc: 'Ligne 1\nLigne 2' });
    const { query } = createApolloClient(testHelper, user);

    const { data, errors } = await query({
      query: CATALOG_PRODUCTS_FOR_EXPORT,
      variables: { catalogId: catalog.id },
    });

    expect(errors).toBeUndefined();
    expect(data.catalogProductsForExport).toEqual([
      {
        name: 'Pommes',
        price: 3,
        desc: 'Ligne 1\nLigne 2',
        unitType: Unit.Kilogram,
        active: true,
        imagePath: filesService.getUrl(image.id),
      },
    ]);
  });

  it('imports products, keeping line breaks and copying images', async () => {
    const { user, catalog } = await genCatalogWithAdmin();
    const sourceImage = await filesService.createFromBytes(Buffer.from('fake image'), 'pommes.png');
    const imageUrl = `https://camap.example.org${filesService.getUrl(sourceImage.id)}`;
    const forgedImageUrl = `/file/${sourceImage.id}_0123456789abcdef0123456789abcdef`;
    const { mutate } = createApolloClient(testHelper, user);

    const { data, errors } = await mutate({
      mutation: IMPORT_CATALOG_PRODUCTS,
      variables: {
        catalogId: catalog.id,
        products: [
          productInput('Pommes', imageUrl),
          productInput('Poires', forgedImageUrl),
          productInput('Prunes'),
        ],
      },
    });

    expect(errors).toBeUndefined();
    expect(data.importCatalogProducts).toEqual({
      importedCount: 3,
      warnings: [{ index: 1, code: 'IMAGE_NOT_FOUND' }],
    });

    const products = await productsRepo.find({ where: { catalogId: catalog.id }, order: { name: 'ASC' } });
    expect(products.map((product) => product.name)).toEqual(['Poires', 'Pommes', 'Prunes']);
    const [poires, pommes, prunes] = products;
    expect(pommes.desc).toBe('Ligne 1\nLigne "2"');
    expect(pommes.unitType).toBe(Unit.Kilogram);
    // tinyint(1) column : read back as 1
    expect(pommes.organic).toBeTruthy();
    expect(poires.imageId).toBeNull();
    expect(prunes.imageId).toBeNull();
    // the image is a copy, not shared with the source
    expect(pommes.imageId).not.toBeNull();
    expect(pommes.imageId).not.toBe(sourceImage.id);
    const copiedImage = await filesService.findOne(pommes.imageId);
    expect(copiedImage.data.toString()).toBe('fake image');
  });

  it('rejects invalid products without creating any', async () => {
    const { user, catalog } = await genCatalogWithAdmin();
    const { mutate } = createApolloClient(testHelper, user);

    const { data, errors } = await mutate({
      mutation: IMPORT_CATALOG_PRODUCTS,
      variables: {
        catalogId: catalog.id,
        products: [productInput('Pommes'), { ...productInput(''), price: -1 }],
      },
    });

    expect(data).toBeFalsy();
    expect(errors).toBeDefined();
    await expect(productsRepo.count({ where: { catalogId: catalog.id } })).resolves.toBe(0);
  });

  it('refuses a user who cannot manage the catalog', async () => {
    const { catalog } = await genCatalogWithAdmin();
    const otherUser = await generators.genUser({});
    const { query, mutate } = createApolloClient(testHelper, otherUser);

    const exportResult = await query({
      query: CATALOG_PRODUCTS_FOR_EXPORT,
      variables: { catalogId: catalog.id },
    });
    const importResult = await mutate({
      mutation: IMPORT_CATALOG_PRODUCTS,
      variables: { catalogId: catalog.id, products: [productInput('Pommes')] },
    });

    expect(exportResult.errors).toBeDefined();
    expect(importResult.errors).toBeDefined();
    await expect(productsRepo.count({ where: { catalogId: catalog.id } })).resolves.toBe(0);
  });
});
