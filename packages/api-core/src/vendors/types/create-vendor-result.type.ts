import { Field, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { VendorSearchResult } from './vendor-search-result.type';

export enum VendorDuplicateField {
  EMAIL = 'EMAIL',
  COMPANY_NUMBER = 'COMPANY_NUMBER',
}

registerEnumType(VendorDuplicateField, { name: 'VendorDuplicateField' });

@ObjectType()
export class VendorDuplicate {
  /** Information déjà utilisée par la fiche existante */
  @Field(() => VendorDuplicateField)
  field: VendorDuplicateField;

  @Field(() => VendorSearchResult)
  vendor: VendorSearchResult;
}

/** Une fiche sans coordonnées n'apparaît pas sur la carte : l'adresse doit être localisée. */
export enum VendorAddressProblem {
  NOT_FOUND = 'NOT_FOUND',
  /** la recherche d'adresses ne répond pas */
  UNAVAILABLE = 'UNAVAILABLE',
}

registerEnumType(VendorAddressProblem, { name: 'VendorAddressProblem' });

/** Soit le producteur est créé, soit une fiche existante ou son adresse l'en empêche. */
@ObjectType()
export class CreateVendorResult {
  @Field(() => Int, { nullable: true })
  vendorId: number | null;

  @Field(() => VendorDuplicate, { nullable: true })
  duplicate: VendorDuplicate | null;

  @Field(() => VendorAddressProblem, { nullable: true })
  addressProblem: VendorAddressProblem | null;
}
