import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { StockTracking } from 'camap-common';
import { DeepPartial, In, Repository } from 'typeorm';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { FilesService } from '../../files/file.service';
import { CatalogEntity } from '../entities/catalog.entity';
import { ProductEntity } from '../entities/product.entity';
import { ExportedProduct } from '../types/exported-product.type';
import { ProductImportInput } from '../types/product-import.input';
import {
  ProductImportResult,
  ProductImportWarning,
  ProductImportWarningCode,
} from '../types/product-import-result.type';
import { CatalogsService } from './catalogs.service';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(ProductEntity)
    private readonly productsRepo: Repository<ProductEntity>,
    @Inject(forwardRef(() => CatalogsService))
    private readonly catalogsService: CatalogsService,
    private readonly filesService: FilesService,
  ) {}

  findOneById(id: number, lock = false) {
    return this.productsRepo.findOne(id, {
      ...(lock ? { lock: { mode: 'pessimistic_write' } } : {}),
    });
  }

  findOneByRefAndCatalogId(ref: string, catalogId: number) {
    return this.productsRepo.findOne({
      ref,
      catalogId,
    });
  }

  findByIds(ids: number[]) {
    return this.productsRepo.findByIds(ids);
  }

  findByCatalogId(catalogId: number) {
    return this.productsRepo.find({ where: { catalogId } });
  }

  async findByCatalogIds(catalogIds: number[]): Promise<ProductEntity[]> {
    if (!catalogIds.length) return [];
    return this.productsRepo.find({ where: { catalogId: In(catalogIds) } });
  }

  /**
   * Get products from the active catalogs of a group
   */
  async getFromActiveCatalogsInGroup(
    groupId: number,
    activeCatalogs?: CatalogEntity[],
  ) {
    let activeCatalogsIds: number[];
    if (!activeCatalogs) {
      activeCatalogsIds = (
        await this.catalogsService.getActiveCatalogsFromActiveVendorsInGroup(groupId)
      ).map((c) => c.id);
    } else {
      activeCatalogsIds = activeCatalogs.map((c) => c.id);
    }
    if (!activeCatalogsIds.length) return [];
    return this.productsRepo.find({
      where: { catalogId: In(activeCatalogsIds) },
    });
  }

  @Transactional()
  async update(productId: number, updatedProduct: DeepPartial<ProductEntity>) {
    return this.productsRepo.update(productId, updatedProduct);
  }

  async getImage(product: ProductEntity) {
    if (!product.imageId) {
      return `/img/taxo/grey/legumes.png`;
    }
    return this.filesService.getUrl(product.imageId);
  }

  /**
   * Products of a catalog as written in a CSV export
   */
  async getCatalogProductsForExport(catalogId: number): Promise<ExportedProduct[]> {
    const products = await this.productsRepo.find({
      where: { catalogId },
      order: { name: 'ASC' },
    });
    return products.map((product) => ({
      name: product.name,
      price: product.price,
      ref: product.ref,
      desc: product.desc,
      vat: product.vat,
      qt: product.qt,
      unitType: product.unitType,
      organic: product.organic,
      bulk: product.bulk,
      variablePrice: product.variablePrice,
      active: product.active,
      imagePath: product.imageId ? this.filesService.getUrl(product.imageId) : null,
    }));
  }

  /**
   * Create products in a catalog from imported data.
   * All products are created, or none if an error occurs.
   * Images are copied, so that changing the image of a product never alters another one.
   */
  @Transactional()
  async importProducts(
    catalogId: number,
    productInputs: ProductImportInput[],
  ): Promise<ProductImportResult> {
    const warnings: ProductImportWarning[] = [];

    for (const [index, productInput] of productInputs.entries()) {
      const imageId = await this.copyImportedImage(productInput.imageUrl);
      if (productInput.imageUrl && !imageId) {
        warnings.push({ index, code: ProductImportWarningCode.IMAGE_NOT_FOUND });
      }

      const product = this.productsRepo.create({
        catalogId,
        name: productInput.name.trim(),
        price: productInput.price,
        ref: productInput.ref?.trim() || null,
        desc: productInput.desc || null,
        vat: productInput.vat,
        qt: productInput.qt ?? null,
        unitType: productInput.unitType,
        organic: productInput.organic,
        bulk: productInput.bulk,
        variablePrice: productInput.variablePrice,
        active: productInput.active,
        multiWeight: false,
        stock: null,
        stockTracking: StockTracking.Disabled,
        stockTrackingPerDistrib: null,
        imageId,
      });
      await this.productsRepo.save(product);
    }

    return { importedCount: productInputs.length, warnings };
  }

  /**
   * Copy the Camap file pointed by a signed file URL, returns the new file id
   */
  private async copyImportedImage(imageUrl?: string | null): Promise<number | null> {
    if (!imageUrl) return null;
    const sourceFileId = FilesService.getFileIdFromSignedUrl(imageUrl);
    if (!sourceFileId) return null;
    const sourceFile = await this.filesService.findOne(sourceFileId);
    if (!sourceFile || !sourceFile.data) return null;
    const copiedFile = await this.filesService.createFromBytes(sourceFile.data, sourceFile.name);
    return copiedFile.id;
  }
}
