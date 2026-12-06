import { Field, Float, InputType, Int } from '@nestjs/graphql';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * A product read from a CSV file, to be created in a catalog
 */
@InputType()
export class ProductImportInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  readonly name: string;

  @Field(() => Float)
  @IsNumber()
  @Min(0)
  readonly price: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  readonly ref?: string | null;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  readonly desc?: string | null;

  @Field(() => Float)
  @IsNumber()
  @Min(0)
  @Max(100)
  readonly vat: number;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  readonly qt?: number | null;

  /** Unit enum index : Piece, Kilogram, Gram, Litre, Centilitre, Millilitre */
  @Field(() => Int)
  @IsInt()
  @Min(0)
  @Max(5)
  readonly unitType: number;

  @Field()
  @IsBoolean()
  readonly organic: boolean;

  @Field()
  @IsBoolean()
  readonly bulk: boolean;

  @Field()
  @IsBoolean()
  readonly variablePrice: boolean;

  @Field()
  @IsBoolean()
  readonly active: boolean;

  /** URL of a Camap file (/file/<id>_<sign>), the image is copied to the new product */
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  readonly imageUrl?: string | null;
}
