import { ForbiddenException } from '@nestjs/common';
import { UserEntity } from '../../users/models/user.entity';
import { VendorDisabledReason, VendorEntity } from '../entities/vendor.entity';
import { assertVendorNotLockedForUser } from './vendor.service';

jest.mock('typeorm-transactional-cls-hooked', () => ({
  Transactional: () => () => ({}),
}));

const OWNER_ID = 1;

const makeVendor = (disabled: VendorDisabledReason | null, userId: number | null = OWNER_ID): VendorEntity => {
  const vendor = new VendorEntity();
  vendor.userId = userId;
  vendor.disabled = disabled;
  return vendor;
};

const makeUser = (id: number, rights = 0): UserEntity => {
  const user = new UserEntity();
  user.id = id;
  user.rights = rights;
  return user;
};

describe('assertVendorNotLockedForUser', () => {
  const owner = makeUser(OWNER_ID);

  it('laisse passer un producteur actif', () => {
    expect(() => assertVendorNotLockedForUser(makeVendor(null), owner)).not.toThrow();
  });

  it.each([
    VendorDisabledReason.IncompleteLegalInfos,
    VendorDisabledReason.NotCompliantWithPolicy,
    VendorDisabledReason.Banned,
    VendorDisabledReason.Inactive,
  ])('refuse au propriétaire d\'un producteur désactivé (raison %s)', (reason) => {
    expect(() => assertVendorNotLockedForUser(makeVendor(reason), owner)).toThrow(ForbiddenException);
  });

  it('laisse le super admin modifier un producteur désactivé', () => {
    const superAdmin = makeUser(2, 1);
    expect(() => assertVendorNotLockedForUser(makeVendor(VendorDisabledReason.Inactive), superAdmin)).not.toThrow();
  });

  it('ne concerne pas les autres utilisateurs (leurs droits sont vérifiés ailleurs)', () => {
    const coordinator = makeUser(3);
    expect(() => assertVendorNotLockedForUser(makeVendor(VendorDisabledReason.Inactive, null), coordinator)).not.toThrow();
  });

  it('raison IncompleteLegalInfos : la fiche reste modifiable', () => {
    expect(() => assertVendorNotLockedForUser(
      makeVendor(VendorDisabledReason.IncompleteLegalInfos), owner, { allowProfileEdit: true },
    )).not.toThrow();
  });

  it('autres raisons : la fiche n\'est plus modifiable', () => {
    expect(() => assertVendorNotLockedForUser(
      makeVendor(VendorDisabledReason.Inactive), owner, { allowProfileEdit: true },
    )).toThrow(ForbiddenException);
  });
});
