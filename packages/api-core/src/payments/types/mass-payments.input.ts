import { Field, Float, InputType, Int } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { ArrayNotEmpty, IsIn, IsInt, IsNumber, IsString, MaxLength, NotEquals, ValidateNested } from 'class-validator';
import { MANUAL_PAYMENT_TYPES, PaymentTypeId } from '../interfaces';

export const PAYMENT_LABEL_MAX_LENGTH = 128;

@InputType()
export class MassPaymentInput {
  @Field(() => Int)
  @IsInt()
  readonly subscriptionId: number;

  /** Membre qui paie */
  @Field(() => Int)
  @IsInt()
  readonly userId: number;

  /** Négatif pour un remboursement */
  @Field(() => Float)
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @NotEquals(0)
  readonly amount: number;

  @Field(() => PaymentTypeId)
  @IsIn(MANUAL_PAYMENT_TYPES)
  readonly type: PaymentTypeId;

  @Field()
  @IsString()
  @MaxLength(PAYMENT_LABEL_MAX_LENGTH)
  readonly label: string;
}

@InputType()
export class MassPaymentsInput {
  @Field(() => [MassPaymentInput])
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => MassPaymentInput)
  readonly payments: MassPaymentInput[];
}
