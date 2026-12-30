import { getRepositoryToken } from '@nestjs/typeorm';
import { addDays } from 'date-fns';
import { Repository } from 'typeorm';
import {
  getNotificationsKey,
  getQuitGroupFromMessageKey,
  getQuitGroupKey,
} from '../src/common/link-keys';
import { DatasetGenerators } from '../src/dev/dataset-generator';
import { GeocodingService } from '../src/geocoding/geocoding.service';
import { GroupEntity } from '../src/groups/entities/group.entity';
import { MembershipEntity } from '../src/groups/entities/membership.entity';
import { UserGroupEntity } from '../src/groups/entities/user-group.entity';
import { VolunteerEntity } from '../src/groups/entities/volunteer.entity';
import { MailsService } from '../src/mails/mails.service';
import { PaymentTypeId } from '../src/payments/interfaces';
import { OperationType } from '../src/payments/OperationType';
import { CryptoService } from '../src/tools/crypto.service';
import { CacheEntity } from '../src/tools/models/cache.entity';
import { RightSite, UserEntity } from '../src/users/models/user.entity';
import { CatalogType } from '../src/vendors/catalog.interface';
import { CatalogEntity } from '../src/vendors/entities/catalog.entity';
import { VendorDisabledReason, VendorEntity } from '../src/vendors/entities/vendor.entity';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

type Rights = Array<{ right: string; params?: string[] | null }>;

const DAY = 24 * 3600 * 1000;

describe('Links of the mails, members and coordinators access (e2e)', () => {
  let helper: TestContextHelper;
  let generators: DatasetGenerators;
  let crypto: CryptoService;
  let group: GroupEntity;
  let otherGroup: GroupEntity;

  const repository = <T>(entity: new () => T) =>
    helper.app.get<Repository<T>>(getRepositoryToken(entity));

  const userIn = async (target: GroupEntity, rights: Rights = []) => {
    const user = await generators.genUser({ rights: [] });
    await generators.genUserGroup({ userIdOrEntity: user, groupIdOrEntity: target, rights });
    return user;
  };

  const isMember = async (user: UserEntity, target: GroupEntity) =>
    Boolean(await repository(UserGroupEntity).findOne({ userId: user.id, groupId: target.id }));

  const send = (
    user: UserEntity | undefined,
    query: string,
    variables: Record<string, unknown>,
  ) => helper.createApolloClient(user).query({ query, variables });

  const expectDenied = async (response: ReturnType<typeof send>) => {
    const { data, errors } = await response;
    Object.values(data ?? {}).forEach((value) => expect(value).toBeNull());
    expect(errors?.[0]?.message).toMatch(
      /Unauthorized|Forbidden|authorization|cannot access|does not have|not a member|not found|invalid claim key|already claimed|same email/,
    );
  };

  const expectAllowed = async (response: ReturnType<typeof send>) => {
    const { data, errors } = await response;
    expect(errors).toBeUndefined();
    return data;
  };

  /** Runs an action, and returns the mails it sends. */
  const captureMails = async (action: () => Promise<unknown>) => {
    const createMail = jest
      .spyOn(helper.app.get(MailsService), 'createBufferedJsonMail')
      .mockResolvedValue(undefined);
    await action();
    const mails = createMail.mock.calls.map(([template, parameters, , recipients]) => ({
      template,
      link: parameters.link as string,
      to: recipients.map(({ email }) => email),
    }));
    createMail.mockRestore();
    return mails;
  };

  beforeAll(async () => {
    helper = await initTestApp();
    // never calls the real providers
    jest
      .spyOn(helper.app.get(GeocodingService), 'geocodeOrTown')
      .mockResolvedValue({ status: 'found', lat: 47.22, lng: -1.55 });
    generators = await helper.getGenerators();
    crypto = helper.app.get(CryptoService);
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  beforeEach(async () => {
    group = await generators.genGroup({});
    otherGroup = await generators.genGroup({});
  });

  describe('links of the mails', () => {
    const readUser = (id: number, controlKey: string, groupId?: number) =>
      send(
        undefined,
        `query($id: Int!, $controlKey: String!, $groupId: Int) {
          getUserFromControlKey(id: $id, controlKey: $controlKey, groupId: $groupId) {
            email notifications { hasEmailNotif4h }
          }
        }`,
        { id, controlKey, groupId },
      );

    const updateNotifications = (userId: number, controlKey: string) =>
      send(
        undefined,
        `mutation($input: UpdateUserNotificationsInput!, $controlKey: String!) {
          updateUserNotificationsByControlKey(input: $input, controlKey: $controlKey) {
            id notifications { hasEmailNotif4h }
          }
        }`,
        { input: { userId, hasEmailNotif4h: true }, controlKey },
      );

    const quitGroup = (userId: number, groupId: number, controlKey: string) =>
      send(
        undefined,
        `mutation($userId: Int!, $groupId: Int!, $controlKey: String!) {
          quitGroupByControlKey(userId: $userId, groupId: $groupId, controlKey: $controlKey) { userId }
        }`,
        { userId, groupId, controlKey },
      );

    it('open the notifications of the user', async () => {
      const user = await userIn(group);
      const key = getNotificationsKey(crypto, user.id);
      const read = await expectAllowed(readUser(user.id, key));
      expect(read.getUserFromControlKey.email).toBe(user.email);
      const updated = await expectAllowed(updateNotifications(user.id, key));
      expect(updated.updateUserNotificationsByControlKey.notifications.hasEmailNotif4h).toBe(true);
    });

    it('let the user quit the group', async () => {
      const user = await userIn(group);
      const key = getQuitGroupKey(crypto, group.id, user.id);
      await expectAllowed(readUser(user.id, key, group.id));
      await expectAllowed(quitGroup(user.id, group.id, key));
      expect(await isMember(user, group)).toBe(false);
    });

    it('do not open another usage, another user nor another group', async () => {
      const user = await userIn(group);
      const otherUser = await userIn(group);
      const keys = [
        '',
        'wrong',
        getNotificationsKey(crypto, otherUser.id),
        getQuitGroupKey(crypto, group.id, user.id),
        // the same link for every recipient of a message
        getQuitGroupFromMessageKey(crypto, user.id),
        // links sent before the usage was part of the key
        crypto.sha1(`${user.id}`),
      ];
      for (const key of keys) {
        await expectDenied(readUser(user.id, key));
        await expectDenied(updateNotifications(user.id, key));
      }
      for (const key of [
        getNotificationsKey(crypto, user.id),
        getQuitGroupKey(crypto, otherGroup.id, user.id),
        getQuitGroupKey(crypto, group.id, otherUser.id),
        getQuitGroupFromMessageKey(crypto, group.id),
        crypto.sha1(`${group.id}${user.id}`),
      ]) {
        await expectDenied(readUser(user.id, key, group.id));
        await expectDenied(quitGroup(user.id, group.id, key));
      }
      expect(await isMember(user, group)).toBe(true);
    });
  });

  describe('claim of a vendor', () => {
    let vendor: VendorEntity;
    let claimer: UserEntity;
    const vendorEmail = 'Ferme@example.com';

    const requestClaim = (user: UserEntity) =>
      send(user, 'mutation($vendorId: Int!) { requestVendorClaim(vendorId: $vendorId) }', {
        vendorId: vendor.id,
      });
    const claim = (user: UserEntity, claimKey: string) =>
      send(
        user,
        'mutation($vendorId: Int!, $claimKey: String!) { claimVendor(vendorId: $vendorId, claimKey: $claimKey) }',
        { vendorId: vendor.id, claimKey },
      );
    const requestKey = async (user: UserEntity) => {
      const mails = await captureMails(() => expectAllowed(requestClaim(user)));
      expect(mails).toHaveLength(1);
      expect(mails[0].to).toEqual([vendor.email]);
      const [, vendorId, key] = mails[0].link.match(/\/vendor\/claim\/(\d+)\/([0-9a-f]+)$/);
      expect(vendorId).toBe(`${vendor.id}`);
      return key;
    };
    const readOwner = async () => (await repository(VendorEntity).findOne(vendor.id))?.userId;

    beforeEach(async () => {
      vendor = await generators.genVendor({ email: vendorEmail });
      claimer = await generators.genUser({ rights: [], email: vendorEmail.toLowerCase() });
    });
    afterEach(async () => {
      await repository(VendorEntity).delete({ email: vendorEmail });
      await repository(UserEntity).delete(claimer.id);
    });

    it('needs the link sent to the email of the vendor', async () => {
      await expectDenied(claim(claimer, ''));
      await expectDenied(claim(claimer, 'wrong'));
      expect(await readOwner()).toBeNull();

      const key = await requestKey(claimer);
      await expectAllowed(claim(claimer, key));
      expect(await readOwner()).toBe(claimer.id);
      await expectDenied(claim(claimer, key));
    });

    it('denies the link to another account, even with the same second email', async () => {
      const key = await requestKey(claimer);
      const otherUser = await generators.genUser({ rights: [] });
      await repository(UserEntity).update(otherUser.id, { email2: vendorEmail });
      await expectDenied(claim(otherUser, key));
      expect(await readOwner()).toBeNull();
      await repository(UserEntity).update(otherUser.id, { email2: null });
    });

    it('denies the link once the email of the vendor has changed', async () => {
      const key = await requestKey(claimer);
      await repository(VendorEntity).update(vendor.id, { email: 'autre@example.com' });
      await repository(UserEntity).update(claimer.id, { email2: 'autre@example.com' });
      await expectDenied(claim(claimer, key));
      await repository(VendorEntity).update(vendor.id, { email: vendorEmail });
    });

    it('sends nothing to a user without the email of the vendor', async () => {
      const stranger = await userIn(group);
      const mails = await captureMails(() => expectDenied(requestClaim(stranger)));
      expect(mails).toHaveLength(0);
    });

    it('merges the vendor into the one the user already has', async () => {
      const owned = await generators.genVendor({});
      await repository(VendorEntity).update(owned.id, { userId: claimer.id });
      const catalog = await generators.genCatalog({ groupIdOrdEntity: group, vendorIdOrdEntity: vendor });

      const data = await expectAllowed(claim(claimer, await requestKey(claimer)));
      expect(data.claimVendor).toBe(owned.id);
      expect((await repository(CatalogEntity).findOne(catalog.id)).vendorId).toBe(owned.id);
      expect(await repository(VendorEntity).findOne(vendor.id)).toBeUndefined();
    });
  });

  describe('email of a vendor', () => {
    let vendor: VendorEntity;
    let coordinator: UserEntity;

    const update = (user: UserEntity, email: string, city = vendor.city) =>
      send(
        user,
        `mutation($vendorId: Int!, $email: String!, $city: String!) {
          updateVendor(
            vendorId: $vendorId, email: $email, city: $city, name: "Ferme", zipCode: "44000",
            companyNumber: "73282932000074", country: "FR"
          ) { id }
        }`,
        { vendorId: vendor.id, email, city },
      );
    const read = () => repository(VendorEntity).findOne(vendor.id);

    beforeEach(async () => {
      vendor = await generators.genVendor({ email: `ferme-${group.id}@example.com` });
      await generators.genCatalog({ groupIdOrdEntity: group, vendorIdOrdEntity: vendor });
      coordinator = await userIn(group, [{ right: 'ContractAdmin' }]);
    });

    it('is not changed by a coordinator, who can still change the other fields', async () => {
      const { errors } = await update(coordinator, coordinator.email, 'Nantes');
      expect(errors?.[0]?.message).toMatch(/Seul un administrateur/);
      expect(await read()).toMatchObject({ email: vendor.email, city: vendor.city });

      await expectAllowed(update(coordinator, vendor.email, 'Nantes'));
      expect(await read()).toMatchObject({ email: vendor.email, city: 'Nantes' });
    });

    it.each([
      ['ended', -20, -10],
      ['future', 10, 20],
    ])('does not prevent a coordinator from editing with an %s catalog', async (_, start, end) => {
      const other = await generators.genVendor({ email: `autre-${group.id}@example.com` });
      vendor = other;
      const catalog = await generators.genCatalog({ groupIdOrdEntity: group, vendorIdOrdEntity: other });
      await repository(CatalogEntity).update(catalog.id, {
        startDate: addDays(new Date(), start),
        endDate: addDays(new Date(), end),
      });
      await expectAllowed(update(coordinator, other.email, 'Nantes'));

      const stranger = await userIn(await generators.genGroup({}), [{ right: 'ContractAdmin' }]);
      expect((await update(stranger, other.email, 'Rennes')).errors).toHaveLength(1);
      expect((await read()).city).toBe('Nantes');
    });

    describe('disabled', () => {
      const SET_IMAGE = `mutation($vendorId: Int!, $image: String!) {
        setVendorImage(
          vendorId: $vendorId, base64EncodedImage: $image, mimeType: "image/png", fileName: "a.png", maxWidth: 10
        ) { id }
      }`;
      const disable = (raw_disabled: VendorDisabledReason) =>
        repository(VendorEntity).update(vendor.id, { raw_disabled });

      it('is read only for a coordinator, even without owner', async () => {
        await disable(VendorDisabledReason.Inactive);
        const { errors } = await update(coordinator, vendor.email, 'Nantes');
        expect(errors?.[0]?.message).toMatch(/Ce producteur est désactivé/);
        const image = await send(coordinator, SET_IMAGE, { vendorId: vendor.id, image: 'x' });
        expect(image.errors?.[0]?.message).toMatch(/Ce producteur est désactivé/);
        expect(await read()).toMatchObject({ city: vendor.city, imageId: vendor.imageId });
      });

      it('can still be completed when its legal information is missing', async () => {
        await disable(VendorDisabledReason.IncompleteLegalInfos);
        await expectAllowed(update(coordinator, vendor.email, 'Nantes'));
        expect((await read()).city).toBe('Nantes');
      });

      it('can still be changed by a super admin', async () => {
        await disable(VendorDisabledReason.Inactive);
        const admin = await generators.genUser({ rights: [RightSite.SuperAdmin] });
        await expectAllowed(update(admin, vendor.email, 'Nantes'));
      });
    });

    it('is changed by a super admin', async () => {
      const admin = await generators.genUser({ rights: [RightSite.SuperAdmin] });
      await expectAllowed(update(admin, `admin-${group.id}@example.com`));
      expect((await read()).email).toBe(`admin-${group.id}@example.com`);
    });

    it('is changed by the owner of the vendor', async () => {
      await repository(VendorEntity).update(vendor.id, { userId: coordinator.id });
      await expectAllowed(update(coordinator, `owner-${group.id}@example.com`));
      expect((await read()).email).toBe(`owner-${group.id}@example.com`);
    });
  });

  it('getActiveVendorsFromGroup is for the managers of the messages of the group', async () => {
    const vendor = await generators.genVendor({});
    await generators.genCatalog({
      groupIdOrdEntity: group,
      vendorIdOrdEntity: vendor,
      startDate: new Date(Date.now() - 30 * DAY),
      endDate: new Date(Date.now() + 365 * DAY),
    });
    const read = (user: UserEntity) =>
      send(user, 'query($groupId: Int!) { getActiveVendorsFromGroup(groupId: $groupId) { id } }', {
        groupId: group.id,
      });

    const data = await expectAllowed(read(await userIn(group, [{ right: 'Messages' }])));
    expect(data.getActiveVendorsFromGroup).toEqual([{ id: vendor.id }]);
    await expectDenied(read(await userIn(group)));
    await expectDenied(read(await userIn(otherGroup, [{ right: 'Messages' }])));
  });

  describe('import of members', () => {
    const run = (
      mutation: 'importAndCreateMembers' | 'sendInvitesToNewMembers',
      user: UserEntity,
      withAccounts: unknown[],
      withoutAccounts: Record<string, string>[] = [],
    ) =>
      send(
        user,
        `mutation($groupId: Int!, $withAccounts: [String!]!, $withoutAccounts: [SendInvitesToNewMembersInput!]!) {
          ${mutation}(groupId: $groupId, withAccounts: $withAccounts, withoutAccounts: $withoutAccounts) {
            withAccounts withoutAccounts invitedAccounts
          }
        }`,
        { groupId: group.id, withAccounts, withoutAccounts },
      );

    it('adds an existing account found by its email', async () => {
      const manager = await userIn(group, [{ right: 'Membership' }]);
      const user = await userIn(otherGroup);
      const data = await expectAllowed(run('importAndCreateMembers', manager, [user.email]));
      expect(data.importAndCreateMembers).toEqual({
        withAccounts: [user.id],
        withoutAccounts: [],
        invitedAccounts: [],
      });
      expect(await isMember(user, group)).toBe(true);
    });

    it('adds nobody from an id or an empty email', async () => {
      const manager = await userIn(group, [{ right: 'Membership' }]);
      const user = await userIn(otherGroup);
      const { errors } = await run('importAndCreateMembers', manager, [user.id]);
      expect(errors).toHaveLength(1);
      const data = await expectAllowed(run('importAndCreateMembers', manager, [`${user.id}`, '', ' ']));
      expect(data.importAndCreateMembers.withAccounts).toEqual([]);
      expect(await isMember(user, group)).toBe(false);
    });

    it('only invites an account without any group', async () => {
      const manager = await userIn(group, [{ right: 'Membership' }]);
      const user = await generators.genUser({ rights: [] });
      const mails = await captureMails(async () => {
        const data = await expectAllowed(run('importAndCreateMembers', manager, [user.email]));
        expect(data.importAndCreateMembers).toEqual({
          withAccounts: [],
          withoutAccounts: [],
          invitedAccounts: [user.id],
        });
      });
      expect(mails.map(({ template, to }) => ({ template, to }))).toEqual([
        { template: 'invitationToJoinGroup.twig', to: [user.email] },
      ]);
      expect(await isMember(user, group)).toBe(false);
    });

    it('sends the password link of a new account by mail only', async () => {
      const manager = await userIn(group, [{ right: 'Membership' }]);
      const email = `nouveau-${group.id}@example.com`;
      let response: string;
      const mails = await captureMails(async () => {
        const data = await expectAllowed(
          run('importAndCreateMembers', manager, [], [{ email, firstName: 'Jeanne', lastName: 'Martin' }]),
        );
        expect(data.importAndCreateMembers.withoutAccounts).toEqual([email]);
        response = JSON.stringify(data);
      });
      const [, token, userId] = mails[0].link.match(/\/forgottenPassword\/([^/]+)\/(\d+)\/true/);
      expect(token).toMatch(/^chp-[0-9a-f]{64}$/);
      expect(response).not.toContain(token);
      expect(await repository(CacheEntity).findOne(token)).toMatchObject({ value: `i${userId}` });
    });

    it('does not return the keys of the invitations', async () => {
      const manager = await userIn(group, [{ right: 'Membership' }]);
      const email = `invite-${group.id}@example.com`;
      const data = await expectAllowed(
        run('sendInvitesToNewMembers', manager, [], [{ email, firstName: 'Jeanne', lastName: 'Martin' }]),
      );
      expect(data.sendInvitesToNewMembers.withoutAccounts).toEqual([email]);
    });

    it('is denied without the members right', async () => {
      const user = await userIn(otherGroup);
      const coordinator = await userIn(group, [{ right: 'ContractAdmin' }]);
      await expectDenied(run('importAndCreateMembers', coordinator, [user.email]));
      await expectDenied(run('sendInvitesToNewMembers', coordinator, [user.email]));
    });
  });

  describe('active catalogs', () => {
    let catalog: CatalogEntity;
    let coordinator: UserEntity;
    let vendorUser: UserEntity;
    let volunteer: UserEntity;

    beforeEach(async () => {
      vendorUser = await generators.genUser({ rights: [] });
      const vendor = await generators.genVendor({});
      await repository(VendorEntity).update(vendor.id, { userId: vendorUser.id });
      coordinator = await generators.genUser({ rights: [], phone: '0102030405' });
      catalog = await generators.genCatalog({
        type: CatalogType.TYPE_VARORDER,
        groupIdOrdEntity: group,
        vendorIdOrdEntity: vendor,
        contactIdOrEntity: coordinator,
        startDate: new Date(Date.now() - 30 * DAY),
        endDate: new Date(Date.now() + 365 * DAY),
      });
      await generators.genUserGroup({
        userIdOrEntity: coordinator,
        groupIdOrEntity: group,
        rights: [{ right: 'ContractAdmin', params: [`${catalog.id}`] }],
      });
      const multiDistrib = await generators.genMultiDistrib({ groupIdOrEntity: group });
      await generators.genDistribution({
        catalogIdOrEntity: catalog,
        multiDistribIdOrEntity: multiDistrib,
      });
      volunteer = await userIn(group);
      const role = await generators.genVolunteerRole({ groupIdOrEntity: group });
      await repository(VolunteerEntity).insert({
        userId: volunteer.id,
        multiDistribId: multiDistrib.id,
        volunteerRoleId: role.id,
      });
    });

    const readActive = (user: UserEntity, fields: string) =>
      send(user, `query($groupId: Int!) { getActiveCatalogs(groupId: $groupId) { ${fields} } }`, {
        groupId: group.id,
      });

    it('give the contact of the coordinator to the members and the vendor only', async () => {
      const readContact = async (user: UserEntity) =>
        (await expectAllowed(readActive(user, 'user { id email phone }'))).getActiveCatalogs[0].user;
      const visible = { id: coordinator.id, email: coordinator.email, phone: '0102030405' };
      expect(await readContact(await userIn(group))).toEqual(visible);
      expect(await readContact(vendorUser)).toEqual(visible);
      expect(await readContact(await userIn(otherGroup))).toEqual({
        id: coordinator.id,
        email: null,
        phone: null,
      });
    });

    it('never give the address of the coordinator', async () => {
      const { errors } = await readActive(await userIn(group), 'user { address1 }');
      expect(errors?.[0]?.message).toMatch(/Cannot query field "address1"/);
    });

    it('give the volunteers to the readers of the attendance sheet only', async () => {
      const fields = 'group { multiDistribs { volunteers { user { id email } } } }';
      const admin = await userIn(group, [{ right: 'GroupAdmin' }]);
      for (const user of [admin, coordinator, vendorUser, volunteer]) {
        const data = await expectAllowed(readActive(user, fields));
        expect(data.getActiveCatalogs[0].group.multiDistribs[0].volunteers).toEqual([
          { user: { id: volunteer.id, email: volunteer.email } },
        ]);
      }
      await expectDenied(readActive(await userIn(group), fields));
      await expectDenied(
        readActive(await userIn(group, [{ right: 'ContractAdmin', params: ['0'] }]), fields),
      );
      await expectDenied(readActive(await userIn(otherGroup, [{ right: 'GroupAdmin' }]), fields));
    });
  });

  describe('data of the whole group', () => {
    const genOperation = async () =>
      generators.genOperation({
        type: OperationType.Payment,
        amount: 10,
        userIdOrEntity: await userIn(group),
        groupIdOrEntity: group,
        data: { type: PaymentTypeId.check },
      });

    const requests: Array<[string, () => Promise<[string, Record<string, unknown>]>]> = [
      [
        'validateOperation',
        async () => ['mutation($id: Int!) { validateOperation(id: $id) { id } }', { id: (await genOperation()).id }],
      ],
      [
        'deleteOperation',
        async () => ['mutation($id: Int!) { deleteOperation(id: $id) }', { id: (await genOperation()).id }],
      ],
      [
        'groupPreviewCatalogs',
        async () => ['query($id: Int!) { groupPreviewCatalogs(id: $id) { users { id email } } }', { id: group.id }],
      ],
      [
        'distributionCycles',
        async () => ['query($id: Int!) { distributionCycles(groupId: $id) { id } }', { id: group.id }],
      ],
      [
        'distributedMultiDistribs',
        async () => ['query($id: Int!) { distributedMultiDistribs(groupId: $id) { id } }', { id: group.id }],
      ],
      [
        'userGroup',
        async () => [
          'query($id: Int!, $userId: Int!) { userGroup(groupId: $id, userId: $userId) { userId } }',
          { id: group.id, userId: (await userIn(group)).id },
        ],
      ],
    ];

    it.each(requests)('%s needs the right on every catalog', async (_, getRequest) => {
      const [query, variables] = await getRequest();
      await expectDenied(send(await userIn(group), query, variables));
      await expectDenied(
        send(await userIn(group, [{ right: 'ContractAdmin', params: ['1'] }]), query, variables),
      );
      await expectAllowed(send(await userIn(group, [{ right: 'ContractAdmin' }]), query, variables));
    });
  });

  describe('memberships', () => {
    let manager: UserEntity;

    beforeEach(async () => {
      group = await generators.genGroup({ hasMembership: true });
      manager = await userIn(group, [{ right: 'Membership' }]);
    });

    const create = (userId: number, distributionId?: number) =>
      send(
        manager,
        `mutation($input: CreateMembershipInput!) { createMembership(input: $input) { user { email } } }`,
        {
          input: {
            userId,
            groupId: group.id,
            year: 2026,
            date: new Date(),
            membershipFee: 10,
            paymentType: 'cash',
            distributionId,
          },
        },
      );

    it('are created for a member, with a distribution of the group', async () => {
      const member = await userIn(group);
      const multiDistrib = await generators.genMultiDistrib({ groupIdOrEntity: group });
      const data = await expectAllowed(create(member.id, multiDistrib.id));
      expect(data.createMembership.user.email).toBe(member.email);
    });

    it('are denied for someone else, or with a distribution of another group', async () => {
      await expectDenied(create((await userIn(otherGroup)).id));
      const otherMultiDistrib = await generators.genMultiDistrib({ groupIdOrEntity: otherGroup });
      await expectDenied(create((await userIn(group)).id, otherMultiDistrib.id));
      expect(await repository(MembershipEntity).count({ groupId: group.id })).toBe(0);
    });
  });

  it('moveBackToWaitingList ignores every person who is not in the group', async () => {
    const manager = await userIn(group, [{ right: 'Membership' }]);
    const outsiders = [await userIn(otherGroup), await userIn(otherGroup), await userIn(otherGroup)];
    const member = await userIn(group);
    const data = await expectAllowed(
      send(
        manager,
        `mutation($userIds: [Int!]!, $groupId: Int!) {
          moveBackToWaitingList(userIds: $userIds, groupId: $groupId, message: "") {
            success { user { id } } errors { userId message }
          }
        }`,
        { groupId: group.id, userIds: [...outsiders, member].map(({ id }) => id) },
      ),
    );
    expect(data.moveBackToWaitingList).toEqual({
      success: [{ user: { id: member.id } }],
      errors: outsiders.map(({ id }) => ({ userId: id, message: 'userNotInGroup' })),
    });
    expect(await isMember(member, group)).toBe(false);
    for (const outsider of outsiders) expect(await isMember(outsider, otherGroup)).toBe(true);
  });
});
