import { Field, Float, InputType, Int } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import { IsBoolean, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const DAY_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

@InputType()
export class UpdateCatalogInput {
  @Field()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  readonly name: string;

  @Field(() => Int)
  @IsInt()
  readonly contactId: number;

  /** Jour (yyyy-MM-dd) */
  @Field()
  @Matches(DAY_REGEX)
  readonly startDate: string;

  /** Jour (yyyy-MM-dd), inclus */
  @Field()
  @Matches(DAY_REGEX)
  readonly endDate: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  readonly firstDistribId?: number | null;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  readonly description?: string | null;

  @Field()
  @IsBoolean()
  readonly usersCanOrder: boolean;

  @Field()
  @IsBoolean()
  readonly stockManagement: boolean;

  @Field()
  @IsBoolean()
  readonly displayPricesOnGroupPage: boolean;

  /** Ignoré pour un contrat variable : le producteur est toujours prévenu */
  @Field()
  @IsBoolean()
  readonly notifyVendorOnOrderEnd: boolean;

  @Field()
  @IsBoolean()
  readonly notifyContactOnOrderEnd: boolean;

  @Field()
  @IsBoolean()
  readonly contractPdfEnabled: boolean;

  /** Contrat variable seulement ; vide = ouverture par défaut des distributions */
  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  readonly orderStartDaysBeforeDistrib?: number | null;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  readonly orderEndHoursBeforeDistrib?: number | null;

  /** Contrat variable seulement */
  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  readonly distribMinOrdersTotal?: number | null;

  /** Contrat variable seulement */
  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  readonly catalogMinOrdersTotal?: number | null;

  /** Comptes clos ; null = clôture automatique après la fin du catalogue, absent = inchangé */
  @Field(() => Boolean, { nullable: true })
  @IsOptional()
  @IsBoolean()
  readonly paymentsClosed?: boolean | null;
}
