import { Field, InputType, Int } from '@nestjs/graphql';
import { IsInt, Max, Min } from 'class-validator';
import { CatalogType } from '../catalog.interface';
import { UpdateCatalogInput } from './update-catalog.input';

export const MAX_VOLUNTEER_ROLES = 20;

@InputType()
export class CreateCatalogInput extends UpdateCatalogInput {
  @Field(() => Int)
  @IsInt()
  readonly vendorId: number;

  @Field(() => CatalogType)
  @IsInt()
  readonly type: CatalogType;

  /** Nombre de bénévoles par distribution : autant de rôles de permanence sont créés */
  @Field(() => Int)
  @IsInt()
  @Min(0)
  @Max(MAX_VOLUNTEER_ROLES)
  readonly distributorNum: number;
}
