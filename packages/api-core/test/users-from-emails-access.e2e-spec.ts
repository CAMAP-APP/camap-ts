import { DatasetGenerators } from '../src/dev/dataset-generator';
import { GroupEntity } from '../src/groups/entities/group.entity';
import { UserEntity } from '../src/users/models/user.entity';
import { MAX_EMAILS_PER_ACCOUNT_LOOKUP } from '../src/users/users.resolver';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

type Rights = Array<{ right: string; params?: string[] | null }>;

type ExistingAccount = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  email2: string | null;
};

const accountsQuery = `query($groupId: Int!, $emails: [String!]!) {
  getUsersFromEmails(groupId: $groupId, emails: $emails) {
    id firstName lastName email email2
  }
}`;

describe('Existing accounts lookup access (e2e)', () => {
  let helper: TestContextHelper;
  let generators: DatasetGenerators;
  let group: GroupEntity;
  let otherGroup: GroupEntity;
  let account: UserEntity;

  beforeAll(async () => {
    helper = await initTestApp();
    generators = await helper.getGenerators();
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  const userIn = async (target: GroupEntity, rights: Rights = []) => {
    const user = await generators.genUser({ rights: [] });
    await generators.genUserGroup({
      userIdOrEntity: user,
      groupIdOrEntity: target,
      rights,
    });
    return user;
  };

  beforeEach(async () => {
    group = await generators.genGroup({});
    otherGroup = await generators.genGroup({});
    // An account outside the group, as when importing new members
    account = await generators.genUser({ rights: [] });
  });

  const lookup = (
    user: UserEntity,
    groupId: number,
    emails: string[],
    query = accountsQuery,
  ) =>
    helper.createApolloClient(user).query<{
      getUsersFromEmails: ExistingAccount[];
    }>({ query, variables: { groupId, emails } });

  const expectDenied = async (
    user: UserEntity,
    groupId: number,
    messagePattern: RegExp,
  ) => {
    const { data, errors } = await lookup(user, groupId, [account.email]);
    expect(data).toBeUndefined();
    expect(errors?.[0]?.message).toMatch(messagePattern);
  };

  it('denies the lookup to a member without management rights', async () => {
    await expectDenied(await userIn(group), group.id, /membership right/);
  });

  it.each(['Messages', 'GroupAdmin'])(
    'denies the lookup to a %s manager without the membership right',
    async (right) => {
      await expectDenied(await userIn(group, [{ right }]), group.id, /membership right/);
    },
  );

  it('denies the lookup to a members manager of another group', async () => {
    const outsider = await userIn(otherGroup, [{ right: 'Membership' }]);
    await expectDenied(outsider, group.id, /membership right/);
  });

  it('rejects an unknown group', async () => {
    const manager = await userIn(group, [{ right: 'Membership' }]);
    await expectDenied(manager, group.id + 100000, /not found/);
  });

  it('returns the matching accounts to a members manager', async () => {
    const manager = await userIn(group, [{ right: 'Membership' }]);
    const { data, errors } = await lookup(manager, group.id, [
      account.email,
      'nobody@example.com',
    ]);
    expect(errors).toBeUndefined();
    expect(data.getUsersFromEmails).toEqual([
      {
        id: account.id,
        firstName: account.firstName,
        lastName: account.lastName,
        email: account.email,
        email2: account.email2 ?? null,
      },
    ]);
  });

  it('returns an empty list without emails', async () => {
    const manager = await userIn(group, [{ right: 'Membership' }]);
    const { data, errors } = await lookup(manager, group.id, []);
    expect(errors).toBeUndefined();
    expect(data.getUsersFromEmails).toEqual([]);
  });

  it('limits the number of emails', async () => {
    const manager = await userIn(group, [{ right: 'Membership' }]);
    const emails = Array.from(
      { length: MAX_EMAILS_PER_ACCOUNT_LOOKUP + 1 },
      (_, i) => `r${i}@example.com`,
    );
    const { data, errors } = await lookup(manager, group.id, emails);
    expect(data).toBeUndefined();
    expect(errors?.[0]?.message).toMatch(/Too many emails/);
  });

  it.each(['phone', 'address1', 'city', 'birthDate'])(
    'does not expose the %s of the accounts',
    async (field) => {
      const manager = await userIn(group, [{ right: 'Membership' }]);
      const { data, errors } = await lookup(
        manager,
        group.id,
        [account.email],
        `query($groupId: Int!, $emails: [String!]!) {
          getUsersFromEmails(groupId: $groupId, emails: $emails) { id ${field} }
        }`,
      );
      expect(data).toBeUndefined();
      expect(errors?.[0]?.message).toMatch(/Cannot query field/);
    },
  );
});
