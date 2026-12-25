import { Field, ObjectType } from '@nestjs/graphql';
import { UserPreview } from './user-preview.type';

/** Responsable d'un groupe ou d'un catalogue. Coordonnées réservées aux membres et au producteur. */
@ObjectType()
export class Contact extends UserPreview {
  @Field({ nullable: true })
  email?: string;

  @Field({ nullable: true })
  phone?: string;
}
