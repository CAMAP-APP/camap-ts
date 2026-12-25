import { UserEntity } from './models/user.entity';
import { hasFlag } from '../common/haxeCompat';
import { UserFlags } from './models/user-flags';
import { Contact } from './types/contact.type';

export const userHasEmailNotif4h = (user: UserEntity) => {
  return hasFlag(UserFlags.HasEmailNotif4h, user.flags);
};

export const userHasEmailNotif24h = (user: UserEntity) => {
  return hasFlag(UserFlags.HasEmailNotif24h, user.flags);
};

export const userHasEmailNotifOuverture = (user: UserEntity) => {
  return hasFlag(UserFlags.HasEmailNotifOuverture, user.flags);
};

/** Un membre ne doit voir de la fiche d'un responsable que ce qui permet de le contacter. */
export const toContact = (user: UserEntity, withContactDetails: boolean): Contact => ({
  id: user.id,
  firstName: user.firstName,
  lastName: user.lastName,
  email: withContactDetails ? user.email : null,
  phone: withContactDetails ? user.phone : null,
});
