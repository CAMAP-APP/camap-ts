import { DatasetGenerators } from '../src/dev/dataset-generator';
import { GroupEntity } from '../src/groups/entities/group.entity';
import { MailsService } from '../src/mails/mails.service';
import { UserGroupsService } from '../src/groups/services/user-groups.service';
import { WaitingListsService } from '../src/groups/services/waitingLists.service';
import { getMaxRecipients } from '../src/messages/message-input.validator';
import { MessagesService } from '../src/messages/messages.service';
import { BufferedJsonMailEntity } from '../src/mails/models/buffered-json-mail.entity';
import { UserEntity } from '../src/users/models/user.entity';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

type Rights = Array<{ right: string; params?: string[] | null }>;

type MessageInput = {
  title: string;
  htmlBody: string;
  senderName: string;
  senderEmail: string;
  recipients: Array<{ email: string; id?: number }>;
  group: { id: number; name: string };
  list: { type: string; name?: string };
  attachments?: Array<{
    filename: string;
    contentType: string;
    content: string;
    encoding: string;
    cid?: string;
  }>;
  slateContent: string;
};

const createMessageMutation = `mutation($input: CreateMessageInput!) {
  createMessage(input: $input) { id }
}`;

describe('Messages access (e2e)', () => {
  let helper: TestContextHelper;
  let generators: DatasetGenerators;
  let group: GroupEntity;
  let otherGroup: GroupEntity;
  let createMailSpy: jest.SpyInstance;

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
    // Mails are not built in the test environment: return a stub to reach the save.
    createMailSpy = jest
      .spyOn(helper.app.get(MailsService), 'createBufferedJsonMail')
      .mockResolvedValue({
        htmlBody: '<p>rendered</p>',
        cdate: new Date(),
      } as BufferedJsonMailEntity);
  });

  afterEach(() => {
    createMailSpy.mockRestore();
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

  const buildInput = (overrides: Partial<MessageInput> = {}): MessageInput => ({
    title: 'Hello',
    htmlBody: '<p>Hello</p>',
    senderName: 'Sender',
    senderEmail: 'sender@example.com',
    recipients: [{ email: 'member@example.com' }],
    group: { id: group.id, name: '' },
    list: { type: 'freeList' },
    slateContent: '[]',
    ...overrides,
  });

  const sendMessage = (user: UserEntity, input: MessageInput) =>
    helper.createApolloClient(user).mutate<{
      createMessage: { id: number };
    }>({ mutation: createMessageMutation, variables: { input } });

  const storedMessage = async (id: number) => {
    const message = await helper.app.get(MessagesService).findOneById(id);
    return { ...message, recipients: JSON.parse(message.recipients) as string[] };
  };

  const expectRejected = async (
    user: UserEntity,
    input: MessageInput,
    messagePattern: RegExp,
  ) => {
    const { data, errors } = await sendMessage(user, input);
    expect(data).toBeUndefined();
    expect(errors?.[0]?.message).toMatch(messagePattern);
    expect(createMailSpy).not.toHaveBeenCalled();
  };

  const lastMailParameters = () => {
    expect(createMailSpy).toHaveBeenCalledTimes(1);
    const [, templateParameters, subject, recipients, sender] =
      createMailSpy.mock.calls[0];
    return { templateParameters, subject, recipients, sender };
  };

  it('denies sending to a member without the messages right', async () => {
    const member = await userIn(group);
    await expectRejected(member, buildInput(), /cannot access messages/);
  });

  it.each(['Membership', 'GroupAdmin'])(
    'denies sending to a %s manager without the messages right',
    async (right) => {
      const manager = await userIn(group, [{ right }]);
      await expectRejected(manager, buildInput(), /cannot access messages/);
    },
  );

  it('denies sending in a group managed by someone else', async () => {
    const outsider = await userIn(otherGroup, [{ right: 'Messages' }]);
    await expectRejected(outsider, buildInput(), /cannot access messages/);
  });

  it('sends with the group stored in database', async () => {
    const manager = await userIn(group, [{ right: 'Messages' }]);
    const { data, errors } = await sendMessage(
      manager,
      buildInput({ group: { id: group.id, name: 'Forged name' } }),
    );
    expect(errors).toBeUndefined();
    const message = await storedMessage(data.createMessage.id);
    expect(message.recipients).toEqual(['member@example.com']);
    expect(message.amapId).toBe(group.id);

    const { templateParameters, sender } = lastMailParameters();
    expect(templateParameters.groupName).toBe(group.name);
    expect(templateParameters.groupId).toBe(group.id);
    expect(sender).toMatchObject({
      firstName: 'Sender',
      email: 'sender@example.com',
      id: manager.id,
    });
  });

  it('sanitizes the message html', async () => {
    const manager = await userIn(group, [{ right: 'Messages' }]);
    const { errors } = await sendMessage(
      manager,
      buildInput({
        htmlBody:
          '<p style="text-align: center">Hi <strong>all</strong></p>' +
          '<script>alert(1)</script><img src="x" onerror="alert(1)">' +
          '<a href="javascript:alert(1)">link</a>',
      }),
    );
    expect(errors).toBeUndefined();

    const { text } = lastMailParameters().templateParameters;
    expect(text).toContain('<p style="text-align:center">Hi <strong>all</strong></p>');
    expect(text).not.toMatch(/script|onerror|javascript:/i);
  });

  it('cleans the sender name, the subject and the recipients', async () => {
    const manager = await userIn(group, [{ right: 'Messages' }]);
    const { data, errors } = await sendMessage(
      manager,
      buildInput({
        title: 'Hello\r\nBcc: someone@example.com',
        senderName: 'Evil\r\n<x@example.com>, "Name"',
        recipients: [
          { email: 'member@example.com' },
          { email: 'MEMBER@example.com' },
          { email: 'not-an-email' },
        ],
      }),
    );
    expect(errors).toBeUndefined();
    expect((await storedMessage(data.createMessage.id)).recipients).toEqual([
      'member@example.com',
    ]);

    const { subject, recipients, sender } = lastMailParameters();
    expect(recipients).toEqual([{ email: 'member@example.com' }]);
    expect(subject).not.toMatch(/[\r\n]/);
    expect(sender.firstName).toBe('Evil x@example.com Name');
  });

  it('falls back to the group name when the sender name is empty', async () => {
    const manager = await userIn(group, [{ right: 'Messages' }]);
    const { errors } = await sendMessage(manager, buildInput({ senderName: ' ' }));
    expect(errors).toBeUndefined();
    expect(lastMailParameters().sender.firstName).toBe(group.name);
  });

  it('rejects an invalid sender email', async () => {
    const manager = await userIn(group, [{ right: 'Messages' }]);
    await expectRejected(
      manager,
      buildInput({ senderEmail: 'a@b.c>\r\nBcc: x@y.z' }),
      /Invalid sender email/,
    );
  });

  it('rejects a message without valid recipient', async () => {
    const manager = await userIn(group, [{ right: 'Messages' }]);
    await expectRejected(
      manager,
      buildInput({ recipients: [{ email: 'not-an-email' }] }),
      /No valid recipient/,
    );
  });

  it('limits the number of recipients to the size of the group', async () => {
    const manager = await userIn(group, [{ right: 'Messages' }]);
    await userIn(group);
    const maxRecipients = getMaxRecipients(
      await helper.app.get(UserGroupsService).getNumberOfMembers(group.id),
      await helper.app
        .get(WaitingListsService)
        .getNumberOfWaitingUsersInGroup(group.id),
    );
    // At least the two members' addresses plus the free addresses margin.
    expect(maxRecipients).toBeGreaterThanOrEqual(2 * 2 + 50);
    const recipients = (count: number) =>
      Array.from({ length: count }, (_, i) => ({ email: `r${i}@example.com` }));

    const { errors } = await sendMessage(
      manager,
      buildInput({ recipients: recipients(maxRecipients) }),
    );
    expect(errors).toBeUndefined();

    createMailSpy.mockClear();
    await expectRejected(
      manager,
      buildInput({ recipients: recipients(maxRecipients + 1) }),
      /Too many recipients/,
    );
  });

  it('rejects malformed attachments', async () => {
    const manager = await userIn(group, [{ right: 'Messages' }]);
    const attachment = {
      filename: 'file.txt',
      contentType: 'text/plain',
      content: 'aGVsbG8=',
      encoding: 'base64',
    };
    await expectRejected(
      manager,
      buildInput({ attachments: [{ ...attachment, encoding: 'utf8' }] }),
      /Invalid attachment encoding/,
    );
    await expectRejected(
      manager,
      buildInput({ attachments: [{ ...attachment, contentType: 'text/plain\r\nX: y' }] }),
      /Invalid attachment/,
    );
    await expectRejected(
      manager,
      buildInput({ attachments: [{ ...attachment, cid: 'a b' }] }),
      /Invalid attachment cid/,
    );

    const { errors } = await sendMessage(manager, buildInput({ attachments: [attachment] }));
    expect(errors).toBeUndefined();
  });
});
