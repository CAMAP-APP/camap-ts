import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { WaitingListEntity } from '../src/entities/waiting-list.entity';
import { FilesService } from '../src/files/file.service';
import { CsaSubscriptionEntity } from '../src/groups/entities/csa-subscription.entity';
import { GroupEntity } from '../src/groups/entities/group.entity';
import { UserGroupEntity } from '../src/groups/entities/user-group.entity';
import { VolunteerEntity } from '../src/groups/entities/volunteer.entity';
import { MailsService } from '../src/mails/mails.service';
import { DistributionEntity } from '../src/shop/entities/distribution.entity';
import { MultiDistribEntity } from '../src/shop/entities/multi-distrib.entity';
import { CryptoService } from '../src/tools/crypto.service';
import { EntityFileEntity } from '../src/tools/models/entity-file.entity';
import { SessionEntity } from '../src/tools/models/session.entity';
import { UserEntity } from '../src/users/models/user.entity';
import { CatalogType } from '../src/vendors/catalog.interface';
import { CatalogEntity } from '../src/vendors/entities/catalog.entity';
import { VendorEntity } from '../src/vendors/entities/vendor.entity';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

type Rights = Array<{ right: string; params?: string[] | null }>;

describe('Resolvers access (e2e)', () => {
  let helper: TestContextHelper;
  let generators: DatasetGenerators;
  let group: GroupEntity;
  let otherGroup: GroupEntity;

  const repository = <T>(entity: new () => T) =>
    helper.app.get<Repository<T>>(getRepositoryToken(entity));

  const joinGroup = (user: UserEntity, target: GroupEntity, rights: Rights = []) =>
    generators.genUserGroup({ userIdOrEntity: user, groupIdOrEntity: target, rights });

  const userIn = async (target: GroupEntity, rights: Rights = []) => {
    const user = await generators.genUser({ rights: [] });
    await joinGroup(user, target, rights);
    return user;
  };

  const send = (
    user: UserEntity | undefined,
    query: string,
    variables: Record<string, unknown>,
  ) => helper.createApolloClient(user).query({ query, variables });

  const expectDenied = async (response: ReturnType<typeof send>) => {
    const { data, errors } = await response;
    // a nullable query answers null besides the error
    Object.values(data ?? {}).forEach((value) => expect(value).toBeNull());
    expect(errors?.[0]?.message).toMatch(/Unauthorized|Forbidden|Invalid invitation|authorization|cannot access/);
  };

  const expectAllowed = async (response: ReturnType<typeof send>) => {
    const { data, errors } = await response;
    expect(errors).toBeUndefined();
    return data;
  };

  beforeAll(async () => {
    helper = await initTestApp();
    generators = await helper.getGenerators();
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  beforeEach(async () => {
    group = await generators.genGroup({});
    otherGroup = await generators.genGroup({});
  });

  describe('loginAs', () => {
    const loginAs = (user: UserEntity, target: UserEntity, groupId?: number) =>
      send(
        user,
        'mutation($userId: Int!, $groupId: Int) { loginAs(userId: $userId, groupId: $groupId) { id } }',
        { userId: target.id, groupId },
      );

    it('allows an admin of the group for a member of this group only', async () => {
      const admin = await userIn(group, [{ right: 'GroupAdmin' }]);
      const member = await userIn(group);
      const data = await expectAllowed(loginAs(admin, member, group.id));
      expect(data.loginAs.id).toBe(member.id);
    });

    it('allows a super admin without group', async () => {
      const superAdmin = await generators.genUser({ rights: [0] });
      const member = await userIn(group);
      const data = await expectAllowed(loginAs(superAdmin, member));
      expect(data.loginAs.id).toBe(member.id);
    });

    it('denies a member without rights', async () => {
      await expectDenied(loginAs(await userIn(group), await userIn(group), group.id));
    });

    it('denies a member without rights targeting the admin of the group', async () => {
      const admin = await userIn(group, [{ right: 'GroupAdmin' }]);
      await expectDenied(loginAs(await userIn(group), admin, group.id));
    });

    it.each(['Membership', 'ContractAdmin', 'Messages'])(
      'denies a manager with the %s right only',
      async (right) => {
        const manager = await userIn(group, [{ right }]);
        await expectDenied(loginAs(manager, await userIn(group), group.id));
      },
    );

    it('denies an admin for a member of another group', async () => {
      const admin = await userIn(group, [{ right: 'GroupAdmin' }]);
      const outsider = await userIn(otherGroup);
      await expectDenied(loginAs(admin, outsider, group.id));
      await expectDenied(loginAs(admin, outsider, otherGroup.id));
      await expectDenied(loginAs(admin, outsider));
    });

    it('denies an admin for a member of several groups', async () => {
      const admin = await userIn(group, [{ right: 'GroupAdmin' }]);
      const member = await userIn(group);
      await joinGroup(member, otherGroup);
      await expectDenied(loginAs(admin, member, group.id));
    });

    it('denies an admin for a super admin', async () => {
      const admin = await userIn(group, [{ right: 'GroupAdmin' }]);
      const superAdmin = await generators.genUser({ rights: [0] });
      await joinGroup(superAdmin, group);
      await expectDenied(loginAs(admin, superAdmin, group.id));
    });
  });

  describe('user', () => {
    const readUser = (user: UserEntity, id: number) =>
      send(user, 'query($id: Int!) { user(id: $id) { id email } }', { id });

    it('returns the current user', async () => {
      const user = await userIn(group);
      const data = await expectAllowed(readUser(user, user.id));
      expect(data.user.email).toBe(user.email);
    });

    it('denies the account of someone else', async () => {
      await expectDenied(readUser(await userIn(group), (await userIn(group)).id));
    });
  });

  describe('updateUserNotifications', () => {
    const update = (user: UserEntity | undefined, userId: number, controlKey?: string) =>
      send(
        user,
        `mutation($input: UpdateUserNotificationsInput!) {
          updateUserNotifications(input: $input) { id notifications { hasEmailNotif4h } }
        }`,
        { input: { userId, controlKey, hasEmailNotif4h: true } },
      );

    // With NODE_ENV=test, the guard refuses any request without session: test the real behaviour
    const nodeEnv = process.env.NODE_ENV;
    beforeEach(() => {
      process.env.NODE_ENV = 'e2e';
    });
    afterEach(() => {
      process.env.NODE_ENV = nodeEnv;
    });

    it('allows the user, and the link of the mails without session', async () => {
      const user = await userIn(group);
      await expectAllowed(update(user, user.id));

      const controlKey = helper.app.get(CryptoService).sha1(`${user.id}`);
      await expectAllowed(update(undefined, user.id, controlKey));
    });

    it('denies without session nor valid key', async () => {
      const user = await userIn(group);
      await expectDenied(update(undefined, user.id));
      await expectDenied(update(undefined, user.id, 'wrong'));
    });

    it('denies another user', async () => {
      await expectDenied(update(await userIn(group), (await userIn(group)).id));
    });
  });

  describe('getEmailRecipientsByUserIds', () => {
    const readRecipients = async (user: UserEntity, member: UserEntity) => {
      const data = await expectAllowed(
        send(
          user,
          `query($groupId: Int!, $ids: [Int!]!) {
            getEmailRecipientsByUserIds(inGroup: $groupId, ids: $ids) { id }
          }`,
          { groupId: group.id, ids: [member.id] },
        ),
      );
      return data.getEmailRecipientsByUserIds;
    };

    it('returns the recipients to a messages manager only', async () => {
      const member = await userIn(group);
      const manager = await userIn(group, [{ right: 'Messages' }]);
      expect(await readRecipients(manager, member)).toEqual([{ id: member.id }]);
      expect(await readRecipients(await userIn(group), member)).toEqual([]);
      expect(await readRecipients(await userIn(otherGroup), member)).toEqual([]);
    });
  });

  describe('invitations', () => {
    const invitedEmail = 'invite@example.com';

    /** Sends an invitation, and reads its key and its group in the link of the mail. */
    const invite = async () => {
      const createMail = jest
        .spyOn(helper.app.get(MailsService), 'createBufferedJsonMail')
        .mockResolvedValue(undefined);
      await expectAllowed(
        send(
          await userIn(group, [{ right: 'Membership' }]),
          `mutation($groupId: Int!, $withoutAccounts: [SendInvitesToNewMembersInput!]!) {
            sendInvitesToNewMembers(groupId: $groupId, withAccounts: [], withoutAccounts: $withoutAccounts) {
              withAccounts
            }
          }`,
          {
            groupId: group.id,
            withoutAccounts: [{ email: invitedEmail, firstName: 'Jeanne', lastName: 'Martin' }],
          },
        ),
      );
      const { link } = createMail.mock.calls[0][1] as { link: string };
      createMail.mockRestore();
      const [, key, email, groupId] = link.match(/\/invite\/([^/]+)\/([^/]+)\/(\d+)/);
      expect({ email, groupId }).toEqual({ email: invitedEmail, groupId: `${group.id}` });
      return key;
    };

    const readInvitedUser = (groupId: number, invitationKey: string) =>
      send(
        undefined,
        `query($email: String!, $groupId: Int!, $invitationKey: String!) {
          getInvitedUserToRegister(email: $email, groupId: $groupId, invitationKey: $invitationKey) { firstName }
        }`,
        { email: invitedEmail, groupId, invitationKey },
      );

    const register = async (email: string, invitation: Record<string, unknown>) => {
      const sid = `sid-${email}`;
      await repository(SessionEntity).save({
        sid,
        ip: '127.0.0.1',
        lang: 'fr',
        messages: Buffer.from(''),
        lastTime: new Date(),
        createTime: new Date(),
        sdata: Buffer.from(''),
      });
      return send(undefined, 'mutation($input: RegisterInput!) { register(input: $input) { id } }', {
        input: {
          email,
          password: 'Un mot de passe solide 1',
          confirmPassword: 'Un mot de passe solide 1',
          firstName: 'Jeanne',
          lastName: 'Martin',
          sid,
          tos: true,
          ...invitation,
        },
      });
    };

    const isMember = async (userId: number, target: GroupEntity) =>
      Boolean(await repository(UserGroupEntity).findOne({ userId, groupId: target.id }));

    it('returns the invited user with the key of the link only', async () => {
      const key = await invite();
      const data = await expectAllowed(readInvitedUser(group.id, key));
      expect(data.getInvitedUserToRegister).toEqual({ firstName: 'Jeanne' });

      await expectDenied(readInvitedUser(otherGroup.id, key));
      await expectDenied(readInvitedUser(group.id, ''));
      // key of the links sent before the group was part of it
      await expectDenied(
        readInvitedUser(group.id, helper.app.get(CryptoService).sha1(invitedEmail)),
      );
    });

    it('adds the new account to the group of the invitation only', async () => {
      const invitation = { invitedUserEmail: invitedEmail, invitationKey: await invite() };
      await expectDenied(register('a@example.com', { invitedGroupId: group.id }));
      await expectDenied(
        register('a@example.com', { ...invitation, invitedGroupId: otherGroup.id }),
      );
      expect(await repository(UserEntity).count({ email: 'a@example.com' })).toBe(0);

      const data = await expectAllowed(
        register('a@example.com', { ...invitation, invitedGroupId: group.id }),
      );
      expect(await isMember(data.register.id, group)).toBe(true);
      expect(await isMember(data.register.id, otherGroup)).toBe(false);
    });

    it('still registers an account without invitation', async () => {
      const data = await expectAllowed(register('b@example.com', {}));
      expect(await isMember(data.register.id, group)).toBe(false);
    });
  });

  describe('getWaitingListsOfGroup', () => {
    const readWaitingList = (user: UserEntity) =>
      send(
        user,
        'query($groupId: Int!) { getWaitingListsOfGroup(groupId: $groupId) { message user { id } } }',
        { groupId: group.id },
      );

    beforeEach(async () => {
      const candidate = await generators.genUser({ rights: [] });
      await repository(WaitingListEntity).insert({
        amapId: group.id,
        userId: candidate.id,
        raw_date: new Date(),
        message: 'Bonjour',
      });
    });

    it('returns the list to a members manager', async () => {
      const manager = await userIn(group, [{ right: 'Membership' }]);
      const data = await expectAllowed(readWaitingList(manager));
      expect(data.getWaitingListsOfGroup).toHaveLength(1);
    });

    it('denies a member and a manager of another group', async () => {
      await expectDenied(readWaitingList(await userIn(group)));
      await expectDenied(
        readWaitingList(await userIn(otherGroup, [{ right: 'Membership' }])),
      );
    });
  });

  describe('catalogs, distributions and vendors', () => {
    let vendorUser: UserEntity;
    let vendor: VendorEntity;
    let catalog: CatalogEntity;
    let multiDistrib: MultiDistribEntity;
    let distribution: DistributionEntity;
    let subscriber: UserEntity;
    let subscription: CsaSubscriptionEntity;

    const genCatalogWithOrder = async (type: CatalogType) => {
      vendorUser = await generators.genUser({ rights: [] });
      vendor = await generators.genVendor({ email: 'producteur@example.com' });
      await repository(VendorEntity).update(vendor.id, {
        phone: '0102030405',
        showEmail: false,
        showPhone: false,
        userId: vendorUser.id,
      });
      catalog = await generators.genCatalog({
        type,
        groupIdOrdEntity: group,
        vendorIdOrdEntity: vendor,
        startDate: new Date(Date.now() - 30 * 24 * 3600 * 1000),
        endDate: new Date(Date.now() + 365 * 24 * 3600 * 1000),
      });
      multiDistrib = await generators.genMultiDistrib({ groupIdOrEntity: group });
      distribution = await generators.genDistribution({
        catalogIdOrEntity: catalog,
        multiDistribIdOrEntity: multiDistrib,
      });
      subscriber = await userIn(group);
      subscription = await generators.genCsaSubscription({
        catalogIdOrEntity: catalog,
        userIdOrEntity: subscriber,
      });
      await generators.genUserOrder({
        quantity: 1,
        productPrice: 2,
        distributionIdOrEntity: distribution,
        productIdOrEntity: await generators.genProduct({ catalogIdOrEntity: catalog }),
        userIdOrEntity: subscriber,
        csaSubscriptionIdOrEntity: subscription,
      });
    };

    const volunteerFor = async (target: MultiDistribEntity) => {
      const volunteer = await userIn(group);
      const role = await generators.genVolunteerRole({ groupIdOrEntity: group });
      await repository(VolunteerEntity).insert({
        userId: volunteer.id,
        multiDistribId: target.id,
        volunteerRoleId: role.id,
      });
      return volunteer;
    };

    const readOrders = (user?: UserEntity) =>
      send(user, 'query($id: Int!) { distribution(id: $id) { id userOrders { userId } } }', {
        id: distribution.id,
      });

    const readVendorOrders = (user: UserEntity) =>
      send(
        user,
        `query($id: Int!) {
          vendor(id: $id) { allDistributions { distributions { id userOrders { userId } } } }
        }`,
        { id: vendor.id },
      );

    describe('orders of a distribution', () => {
      beforeEach(() => genCatalogWithOrder(CatalogType.TYPE_VARORDER));

      it('returns the orders to the catalog manager, the vendor and the volunteer', async () => {
        const manager = await userIn(group, [
          { right: 'ContractAdmin', params: [`${catalog.id}`] },
        ]);
        for (const user of [manager, vendorUser, await volunteerFor(multiDistrib)]) {
          const data = await expectAllowed(readOrders(user));
          expect(data.distribution.userOrders).toEqual([{ userId: subscriber.id }]);
        }
        const data = await expectAllowed(readVendorOrders(vendorUser));
        expect(data.vendor.allDistributions[0].distributions[0].userOrders).toHaveLength(1);
      });

      it('denies the orders to anyone else', async () => {
        const otherMultiDistrib = await generators.genMultiDistrib({ groupIdOrEntity: group });
        await expectDenied(readOrders());
        await expectDenied(readOrders(await userIn(group)));
        await expectDenied(readOrders(await userIn(group, [{ right: 'ContractAdmin', params: ['0'] }])));
        await expectDenied(readOrders(await volunteerFor(otherMultiDistrib)));
        await expectDenied(readVendorOrders(await userIn(group)));
      });

      it('keeps the next distributions of the vendor page readable', async () => {
        const data = await expectAllowed(
          send(
            await userIn(otherGroup),
            'query($id: Int!) { vendor(id: $id) { nextDistributions { distributions { id } } } }',
            { id: vendor.id },
          ),
        );
        expect(data.vendor.nextDistributions).toHaveLength(1);
      });

      it('keeps the attendance sheet of a volunteer', async () => {
        const data = await expectAllowed(
          send(
            await volunteerFor(multiDistrib),
            `query($catalogId: Int!, $distributionId: Int!) {
              attendanceVariableContract(catalogId: $catalogId, distributionId: $distributionId) {
                distribution { userOrders { userId } }
                subscriptions { user { id } }
              }
            }`,
            { catalogId: catalog.id, distributionId: distribution.id },
          ),
        );
        expect(data.attendanceVariableContract.distribution.userOrders).toHaveLength(1);
      });
    });

    it('keeps the whole attendance sheet of a classic contract for a volunteer', async () => {
      await genCatalogWithOrder(CatalogType.TYPE_CONSTORDERS);
      const otherMultiDistrib = await generators.genMultiDistrib({ groupIdOrEntity: group });
      await generators.genDistribution({
        catalogIdOrEntity: catalog,
        multiDistribIdOrEntity: otherMultiDistrib,
      });
      const data = await expectAllowed(
        send(
          await volunteerFor(otherMultiDistrib),
          `query($catalogId: Int!) {
            attendanceClassicContract(catalogId: $catalogId) {
              distributions { id userOrders { userId } }
            }
          }`,
          { catalogId: catalog.id },
        ),
      );
      expect(data.attendanceClassicContract.distributions).toHaveLength(2);
    });

    describe('subscriptions of a catalog', () => {
      beforeEach(() => genCatalogWithOrder(CatalogType.TYPE_VARORDER));

      it('are returned to the catalog manager', async () => {
        const manager = await userIn(group, [{ right: 'ContractAdmin' }]);
        const data = await expectAllowed(
          send(manager, 'query($id: Int!) { catalog(id: $id) { subscriptions { user { id } } } }', {
            id: catalog.id,
          }),
        );
        expect(data.catalog.subscriptions).toEqual([{ user: { id: subscriber.id } }]);
      });

      it('are denied through the active catalogs, but not their count', async () => {
        const member = await userIn(group);
        const readActive = (fields: string) =>
          send(member, `query($groupId: Int!) { getActiveCatalogs(groupId: $groupId) { ${fields} } }`, {
            groupId: group.id,
          });
        await expectDenied(readActive('subscriptions { user { id email } }'));
        const data = await expectAllowed(readActive('subscriptionsCount'));
        expect(data.getActiveCatalogs).toEqual([{ subscriptionsCount: 1 }]);
      });
    });

    describe('documents of a catalog', () => {
      const readVisibilities = async (user: UserEntity): Promise<string[]> => {
        const data = await expectAllowed(
          send(user, 'query($id: Int!) { vendor(id: $id) { activeCatalogs { documents { visibility } } } }', {
            id: vendor.id,
          }),
        );
        return data.vendor.activeCatalogs[0].documents
          .map(({ visibility }: { visibility: string }) => visibility)
          .sort();
      };

      beforeEach(async () => {
        await genCatalogWithOrder(CatalogType.TYPE_VARORDER);
        const file = await helper.app
          .get(FilesService)
          .createFromBytes(Buffer.from('test'), 'document.pdf');
        await repository(EntityFileEntity).insert(
          ['public', 'members', 'subscribers'].map((data) => ({
            entityType: 'catalog',
            documentType: 'document',
            entityId: catalog.id,
            fileId: file.id,
            data,
          })),
        );
      });

      it('depend on the link of the user with the catalog', async () => {
        const partner = await userIn(group);
        await repository(CsaSubscriptionEntity).update(subscription.id, { userId2: partner.id });
        const manager = await userIn(group, [{ right: 'ContractAdmin' }]);

        for (const user of [subscriber, partner, manager, vendorUser]) {
          expect(await readVisibilities(user)).toEqual(['members', 'public', 'subscribers']);
        }
        expect(await readVisibilities(await userIn(group))).toEqual(['members', 'public']);
        expect(await readVisibilities(await userIn(otherGroup))).toEqual(['public']);
      });
    });

    describe('hidden contact of a vendor', () => {
      const hidden = { email: '', phone: null };
      const visible = { email: 'producteur@example.com', phone: '0102030405' };
      const readContact = async (user: UserEntity) =>
        (
          await expectAllowed(
            send(user, 'query($id: Int!) { vendor(id: $id) { email phone } }', { id: vendor.id }),
          )
        ).vendor;

      beforeEach(() => genCatalogWithOrder(CatalogType.TYPE_VARORDER));

      it('is returned to the vendor and to the managers of its catalogs only', async () => {
        const manager = await userIn(group, [{ right: 'ContractAdmin' }]);
        expect(await readContact(vendorUser)).toEqual(visible);
        expect(await readContact(manager)).toEqual(visible);
        expect(await readContact(await userIn(group))).toEqual(hidden);
      });

      it('is returned to the user having the email of the vendor, to claim it', async () => {
        const claimer = await generators.genUser({ rights: [], email: 'Producteur@example.com' });
        expect(await readContact(claimer)).toEqual(visible);
        await repository(UserEntity).delete(claimer.id);
      });

      it('is returned to everyone once shown', async () => {
        await repository(VendorEntity).update(vendor.id, { showEmail: true, showPhone: true });
        expect(await readContact(await userIn(group))).toEqual(visible);
      });
    });
  });
});
