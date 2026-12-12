import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UseGuards,
} from '@nestjs/common';
import {
  Args,
  Int,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Loader } from '../common/decorators/dataloder.decorator';
import { GqlAuthGuard } from '../common/guards/gql-auth.guard';
import { GroupEntity } from '../groups/entities/group.entity';
import { GroupsLoader } from '../groups/loaders/groups.loader';
import { GroupsService } from '../groups/services/groups.service';
import { UserGroupsService } from '../groups/services/user-groups.service';
import { WaitingListsService } from '../groups/services/waitingLists.service';
import { Group } from '../groups/types/group.type';
import { MailsService } from '../mails/mails.service';
import { UserEntity } from '../users/models/user.entity';
import { User } from '../users/types/user.type';
import { UsersService } from '../users/users.service';
import { CreateMessageInput } from './dto/create-message.input';
import { sanitizeMessageHtml } from './message-html.sanitizer';
import {
  assertMessageSizeAllowed,
  getMaxRecipients,
  normalizeRecipients,
  normalizeSenderEmail,
  normalizeSenderName,
  normalizeSubject,
} from './message-input.validator';
import { MessagesService } from './messages.service';
import { AttachmentUnion, Message } from './models/message.type';
import DataLoader = require('dataloader');

@UseGuards(GqlAuthGuard)
@Resolver(() => Message)
export class MessagesResolver {
  constructor(
    private readonly messagesService: MessagesService,
    private readonly userService: UsersService,
    private readonly userGroupService: UserGroupsService,
    private readonly mailsService: MailsService,
    private readonly groupsService: GroupsService,
    private readonly waitingListsService: WaitingListsService,
  ) {}

  @Query(() => [Message])
  async getMessagesForGroup(
    @Args({ name: 'groupId', type: () => Int }) groupId: number,
    @CurrentUser() currentUser: UserEntity,
  ) {
    await this.userIsAllowedToAccessMessages(currentUser, groupId);
    return this.messagesService.getMessagesForGroup(groupId);
  }

  @Query(() => [Message])
  async getUserMessagesForGroup(
    @Args({ name: 'groupId', type: () => Int }) groupId: number,
    @CurrentUser() currentUser: UserEntity,
  ) {
    await this.userIsAllowedToAccessMessages(currentUser, groupId);
    return this.messagesService.getUserMessagesForGroup(groupId, currentUser.id);
  }

  @Query(() => Message, { name: 'message' })
  async getMessage(
    @Args('id', { type: () => Int }) id: number,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<Message> {
    const message = await this.messagesService.findOneById(id);
    if (!message) throw new NotFoundException('Message not found');

    await this.userIsAllowedToAccessMessages(currentUser, message.amapId);

    let recipients: string[];
    try {
      recipients = JSON.parse(message.recipients);
    } catch (e) {
      throw e;
    }

    return {
      ...message,
      attachments: message.attachments as any, // trick for attachments ResolveField
      recipients,
    };
  }

  @Query(() => [Message])
  async getLatestMessages(@CurrentUser() currentUser: UserEntity) {
    const messages = await this.messagesService.getUserMessages(currentUser.id);

    const fixedMessages: Message[] = [];

    messages.forEach((message) => {
      let recipients: string[];
      try {
        recipients = JSON.parse(message.recipients);
      } catch (e) {
        throw e;
      }

      fixedMessages.push({
        ...message,
        attachments: (message.attachments as any) || [],
        recipients,
      });
    });

    return fixedMessages;
  }

  @ResolveField(() => User)
  async sender(@Parent() parent: Message) {
    return this.userService.findOne(parent.senderId);
  }

  @ResolveField(() => [AttachmentUnion])
  async attachments(@Parent() parent: Message) {
    if (!parent.attachments) return [];
    return parent.attachments.map((a) => {
      if (typeof a === 'string') return { fileName: a, content: '' };
      if ('cid' in a) return a;
      return {
        ...a,
        fileName: (a as { fileName?: string }).fileName || '',
        content: (a as { content?: string }).content || '',
      };
    });
  }

  @ResolveField(() => Group, { nullable: true })
  async group(
    @Parent() parent: Message,
    @Loader(GroupsLoader) groupsLoader: DataLoader<number, GroupEntity>,
  ) {
    if (!parent.amapId) return null;
    return groupsLoader.load(parent.amapId);
  }

  @Transactional()
  @Mutation(() => Message)
  async createMessage(
    @Args({ name: 'input', type: () => CreateMessageInput })
    {
      title,
      htmlBody,
      senderName,
      senderEmail,
      recipients,
      group,
      list,
      attachments,
      slateContent,
    }: CreateMessageInput,
    @CurrentUser() currentUser: UserEntity,
  ) {
    await this.userIsAllowedToAccessMessages(currentUser, group.id);

    // Group name and id come from the database, never from the client.
    const groupEntity = await this.groupsService.findOne(group.id);
    if (!groupEntity) throw new NotFoundException('Group not found');

    const validRecipients = normalizeRecipients(recipients);
    if (validRecipients.length === 0) {
      throw new BadRequestException('No valid recipient.');
    }
    await this.assertRecipientsCountAllowed(
      groupEntity.id,
      validRecipients.length,
    );
    assertMessageSizeAllowed(htmlBody, attachments);

    const mail = await this.mailsService.createBufferedJsonMail(
      'message.twig',
      {
        text: sanitizeMessageHtml(htmlBody),
        quitGroupLink: this.mailsService.getQuitGroupLink(groupEntity.id),
        groupName: groupEntity.name,
        groupId: groupEntity.id,
        list: list?.name,
      },
      normalizeSubject(title),
      validRecipients,
      {
        firstName: normalizeSenderName(senderName, groupEntity.name),
        lastName: '',
        email: normalizeSenderEmail(senderEmail),
        id: currentUser.id,
      },
      true,
      attachments,
    );

    const messageAttachments = (attachments ?? []).map((a) => {
      if (a.cid) {
        return {
          cid: a.cid,
          content: a.content,
          contentType: a.contentType,
          filename: a.filename,
        };
      }
      return {
        fileName: a.filename,
        content: a.content,
        contentType: a.contentType,
        encoding: a.encoding,
      };
    });

    return this.messagesService.create({
      title,
      body: mail.htmlBody,
      senderId: currentUser.id,
      recipients: JSON.stringify(validRecipients.map((r) => r.email)),
      amapId: groupEntity.id,
      date: mail.cdate,
      recipientListId: list.type,
      raw_attachments: JSON.stringify(messageAttachments),
      slateContent,
    });
  }

  /**
   * HELPERS
   */
  private async assertRecipientsCountAllowed(
    groupId: number,
    numberOfRecipients: number,
  ) {
    const [numberOfMembers, numberOfWaitingUsers] = await Promise.all([
      this.userGroupService.getNumberOfMembers(groupId),
      this.waitingListsService.getNumberOfWaitingUsersInGroup(groupId),
    ]);
    const maxRecipients = getMaxRecipients(numberOfMembers, numberOfWaitingUsers);
    if (numberOfRecipients > maxRecipients)
      throw new BadRequestException(
        `Too many recipients (${numberOfRecipients}, max ${maxRecipients}).`,
      );
  }

  private async userIsAllowedToAccessMessages(
    currentUser: UserEntity,
    groupId: number,
  ) {
    const hasRight = await this.userGroupService.canManageMessages(
      currentUser,
      groupId,
    );
    if (!hasRight)
      throw new ForbiddenException(
        `Current user cannot access messages in group ${groupId}.`,
      );
  }
}
