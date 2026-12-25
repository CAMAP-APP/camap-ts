import { Field, ObjectType } from '@nestjs/graphql';
import { UserNotifications } from './user-notifications.type';
import { UserPreview } from './user-preview.type';

/**
 * Compte ouvert par le lien d'un email, sans connexion :
 * seulement ce qu'affichent les écrans « préférences de notification » et « quitter le groupe ».
 */
@ObjectType()
export class ControlKeyUser extends UserPreview {
  @Field()
  email: string;

  @Field({ nullable: true })
  email2?: string;

  @Field({ nullable: true })
  firstName2?: string;

  @Field({ nullable: true })
  lastName2?: string;

  @Field(() => UserNotifications)
  notifications: UserNotifications;
}
