import { Field, InputType } from '@nestjs/graphql';
import { Transform, Type } from 'class-transformer';
import { IsDefined, IsNotEmpty, IsString, MaxLength, ValidateNested } from 'class-validator';
import { PlaceInput } from '../../places/types/place.input';

@InputType()
export class CreateGroupInput {
  /** The maximum length is the one of the column. */
  @Field()
  @Transform(({ value }: { value: unknown }): unknown => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  readonly name: string;

  /** First distribution place */
  @Field(() => PlaceInput)
  @IsDefined()
  @ValidateNested()
  @Type(() => PlaceInput)
  readonly place: PlaceInput;
}
