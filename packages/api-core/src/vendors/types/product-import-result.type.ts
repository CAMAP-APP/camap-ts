import { Field, Int, ObjectType, registerEnumType } from '@nestjs/graphql';

export enum ProductImportWarningCode {
  IMAGE_NOT_FOUND = 'IMAGE_NOT_FOUND',
}

registerEnumType(ProductImportWarningCode, { name: 'ProductImportWarningCode' });

@ObjectType()
export class ProductImportWarning {
  /** Index of the product in the imported list */
  @Field(() => Int)
  index: number;

  @Field(() => ProductImportWarningCode)
  code: ProductImportWarningCode;
}

@ObjectType()
export class ProductImportResult {
  @Field(() => Int)
  importedCount: number;

  @Field(() => [ProductImportWarning])
  warnings: ProductImportWarning[];
}
