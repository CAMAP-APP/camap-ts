import { timingSafeEqual } from 'crypto';
import { CryptoService } from '../tools/crypto.service';

/**
 * Clés des liens envoyés par email.
 * Chaque clé porte sur un seul usage : même calcul que `service.LinkKeyService` de camap-hx,
 * à modifier des deux côtés à la fois.
 */

/** Lien « changer vos préférences de notification ». */
export const getNotificationsKey = (cryptoService: CryptoService, userId: number): string =>
  cryptoService.sha1(`notifications-${userId}`);

/** Lien « quitter ce groupe », valable pour un membre et un groupe. */
export const getQuitGroupKey = (
  cryptoService: CryptoService,
  groupId: number,
  userId: number,
): string => cryptoService.sha1(`quit-group-${groupId}-${userId}`);

/** Lien « quittez ce groupe » de la messagerie : le même pour tous les destinataires, il exige une connexion. */
export const getQuitGroupFromMessageKey = (cryptoService: CryptoService, groupId: number): string =>
  cryptoService.sha1(`quit-group-from-message-${groupId}`);

/**
 * Lien de revendication d'une fiche producteur, envoyé à l'email de la fiche :
 * valable pour un compte, une fiche et l'email que la fiche porte à ce moment.
 * Propre à camap-ts.
 */
export const getVendorClaimKey = (
  cryptoService: CryptoService,
  vendorId: number,
  userId: number,
  vendorEmail: string,
): string => cryptoService.sha1(`vendor-claim-${vendorId}-${userId}-${vendorEmail.trim().toLowerCase()}`);

export const isSameKey = (expectedKey: string, givenKey: string): boolean => {
  const expected = Buffer.from(expectedKey, 'utf8');
  const given = Buffer.from(givenKey, 'utf8');
  return expected.length === given.length && timingSafeEqual(expected, given);
};
