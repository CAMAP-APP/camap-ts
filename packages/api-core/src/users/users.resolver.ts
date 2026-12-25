import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  Args,
  Context,
  GqlExecutionContext,
  Int,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { addressSchemaNotRequired, formatUserName, phoneSchema, userSchema } from 'camap-common';
import { Request, Response } from 'express';
import { AuthService, SID_COOKIE_NAME } from '../auth/auth.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MutationFail } from '../common/decorators/mutation-fail.decorator';
import { TransactionalMutation } from '../common/decorators/transactional-mutation.decorator';
import { GqlAuthGuard } from '../common/guards/gql-auth.guard';
import { GroupsService } from '../groups/services/groups.service';
import { UserGroupsService } from '../groups/services/user-groups.service';
import { MailsService } from '../mails/mails.service';
import { CacheService } from '../tools/cache.service';
import { CryptoService } from '../tools/crypto.service';
import { UpdateUserNotificationsInput } from './dto/update-user-notifications.input';
import { UpdateUserInput } from './dto/update-user.input';
import { UserEntity } from './models/user.entity';
import { ControlKeyUser } from './types/control-key-user.type';
import { ExistingAccount } from './types/existing-account.type';
import { InvitedUser } from './types/invited-user.type';
import { UpdateUserResult } from './types/update-user-result.type';
import { UserNotifications } from './types/user-notifications.type';
import { User } from './types/user.type';
import { UserErrorType } from './user-errors';
import {
  userHasEmailNotif24h,
  userHasEmailNotif4h,
  userHasEmailNotifOuverture,
} from './user.utils';
import { UsersService } from './users.service';
import { getNotificationsKey, getQuitGroupKey, isSameKey } from '../common/link-keys';
import { getInvitationKey } from '../common/utils';
import { In } from 'typeorm';
import { UserGroupEntity } from 'src/groups/entities/user-group.entity';

/** Two addresses per line of a large members import. */
export const MAX_EMAILS_PER_ACCOUNT_LOOKUP = 2000;

@Resolver(() => User)
export class UsersResolver {
  constructor(
    private readonly usersService: UsersService,
    private readonly userGroupsService: UserGroupsService,
    private readonly groupsService: GroupsService,
    private readonly cacheService: CacheService,
    private readonly cryptoService: CryptoService,
    private readonly authService: AuthService,
    private readonly mailsService: MailsService,
  ) {}

  @UseGuards(GqlAuthGuard)
  @Query(() => User, { name: 'me' })
  async getMe(@CurrentUser() user: UserEntity) {
    return user;
  }

  @UseGuards(GqlAuthGuard)
  @Query(() => User, { name: 'user' })
  async getUser(
    @Args({ name: 'id', type: () => Int }) id: number,
    @CurrentUser() currentUser: UserEntity,
  ) {
    if (id !== currentUser.id && !currentUser.isSuperAdmin()) {
      throw new UnauthorizedException();
    }
    return this.usersService.findOne(id);
  }

  /** Lien d'un email : « quitter ce groupe » avec groupId, préférences de notification sinon. */
  @Query(() => ControlKeyUser)
  async getUserFromControlKey(
    @Args({ name: 'id', type: () => Int }) id: number,
    @Args({ name: 'controlKey' }) controlKey: string,
    @Args({ name: 'groupId', type: () => Int, nullable: true }) groupId?: number,
  ): Promise<ControlKeyUser> {
    const expectedKey = groupId
      ? getQuitGroupKey(this.cryptoService, groupId, id)
      : getNotificationsKey(this.cryptoService, id);
    if (!isSameKey(expectedKey, controlKey)) throw new UnauthorizedException();

    const user = await this.usersService.findOne(id);
    if (!user) throw new NotFoundException();
    return this.toControlKeyUser(user);
  }

  @UseGuards(GqlAuthGuard)
  @Query(() => Boolean)
  async isGroupAdmin(
    @Args({ name: 'groupId', type: () => Int }) groupId: number,
    @CurrentUser() currentUser: UserEntity,
  ) {
    return this.userGroupsService.isGroupAdmin(currentUser, groupId);
  }

  @UseGuards(GqlAuthGuard)
  @Query(() => Boolean)
  async canManageAllCatalogs(
    @Args({ name: 'groupId', type: () => Int }) groupId: number,
    @CurrentUser() currentUser: UserEntity,
  ) {
    return this.userGroupsService.canManageAllCatalogs(currentUser, groupId);
  }

  @UseGuards(GqlAuthGuard)
  @Query(() => [User])
  async getEmailRecipientsByUserIds(
    @Args({ name: 'inGroup', type: () => Int }) groupId: number,
    @Args({ name: 'ids', type: () => [Int] }) ids: number[],
    @CurrentUser() currentUser: UserEntity,
  ) {
    if (await this.userGroupsService.canManageMessages(currentUser, groupId)) {
      // console.log("finding message recipients by id", ids, groupId);
      const recipients = (await this.userGroupsService.find({
          where: {
            userId: In(ids),
            groupId
          },
          relations: ['user']
        })).map(ug => (ug as UserGroupEntity).user);
      // console.log(recipients);
      return recipients;
    }
    return [];
  }

  /**
   * Existing accounts matching the given emails, for the members import of a group.
   */
  @UseGuards(GqlAuthGuard)
  @Query(() => [ExistingAccount])
  async getUsersFromEmails(
    @Args({ name: 'groupId', type: () => Int }) groupId: number,
    @Args({ name: 'emails', type: () => [String] }) emails: string[],
    @CurrentUser() currentUser: UserEntity,
  ): Promise<ExistingAccount[]> {
    const group = await this.groupsService.findOne(groupId);
    if (!group) throw new NotFoundException(`Group ${groupId} not found.`);

    const canManageMembers = await this.userGroupsService.canManageMembers(
      currentUser,
      groupId,
    );
    if (!canManageMembers) {
      throw new ForbiddenException(
        `Current user ${currentUser.id} does not have membership right in group ${groupId}.`,
      );
    }

    if (emails.length > MAX_EMAILS_PER_ACCOUNT_LOOKUP) {
      throw new BadRequestException(
        `Too many emails (${emails.length}, max ${MAX_EMAILS_PER_ACCOUNT_LOOKUP}).`,
      );
    }
    if (emails.length === 0) return [];

    const users = await this.usersService.findByEmails(emails);
    return users.map(({ id, firstName, lastName, email, email2 }) => ({
      id,
      firstName,
      lastName,
      email,
      email2,
    }));
  }

  @Query(() => InvitedUser, { nullable: true })
  async getInvitedUserToRegister(
    @Args({ name: 'email', type: () => String }) email: string,
    @Args({ name: 'groupId', type: () => Int }) groupId: number,
    @Args({ name: 'invitationKey', type: () => String }) invitationKey: string,
  ) {
    if (invitationKey !== getInvitationKey(this.cryptoService, email, groupId)) {
      throw new ForbiddenException('Invalid invitation');
    }
    const hashedUserEmail = this.cryptoService.sha1(email);
    const invitedUser = await this.cacheService.get(
      `${CacheService.PREFIXES.invitation}-${hashedUserEmail}`,
    );
    if (!invitedUser) return null;
    return invitedUser;
  }

  @ResolveField(() => UserNotifications)
  async notifications(@Parent() parent: User) {
    const user = await this.usersService.findOne(parent.id);
    if (!user) throw new NotFoundException();
    return this.toNotifications(user);
  }

  @ResolveField(() => Date, { nullable: true })
  async birthDate(@Parent() parent: User) {
    if (!parent.birthDate) return;
    return new Date(parent.birthDate);
  }

  /** */
  @UseGuards(GqlAuthGuard)
  @TransactionalMutation(() => UpdateUserResult)
  @MutationFail([UserErrorType.MailAlreadyInUse])
  async updateUser(
    @Args('input') input: UpdateUserInput,
    @CurrentUser() currentUser: UserEntity,
  ) {
    let validationSchema = userSchema;
    if (input.phone) validationSchema = validationSchema.concat(phoneSchema);
    if (input.zipCode || input.address1 || input.city)
      validationSchema = validationSchema.concat(addressSchemaNotRequired);
    await validationSchema.validate(input);

    if (input.id !== currentUser.id) throw new UnauthorizedException();
    const user = await this.usersService.lock(input.id);
    if (!user) throw new NotFoundException();
    return this.usersService.update({ ...user, ...input });
  }

  @UseGuards(GqlAuthGuard)
  @TransactionalMutation(() => User)
  async updateUserNotifications(
    @Args('input') { userId, ...input }: UpdateUserNotificationsInput,
    @CurrentUser() currentUser: UserEntity,
  ) {
    if (userId !== currentUser.id) throw new UnauthorizedException();
    return this.usersService.updateNotifications(userId, input);
  }

  /** Sans connexion, avec la clé du lien reçu par email. */
  @TransactionalMutation(() => ControlKeyUser)
  async updateUserNotificationsByControlKey(
    @Args('input') { userId, ...input }: UpdateUserNotificationsInput,
    @Args('controlKey') controlKey: string,
  ): Promise<ControlKeyUser> {
    if (!isSameKey(getNotificationsKey(this.cryptoService, userId), controlKey)) {
      throw new UnauthorizedException();
    }
    const user = await this.usersService.findOne(userId);
    if (!user) throw new NotFoundException();
    return this.toControlKeyUser(await this.usersService.updateNotifications(userId, input));
  }

  @UseGuards(GqlAuthGuard)
  @TransactionalMutation(() => Int)
  async deleteAccount(
    @Args('userId', { type: () => Int }) userId: number,
    @Args('password') password: string,
    @Context() context: GqlExecutionContext,
    @CurrentUser() currentUser: UserEntity,
  ) {
    if (userId !== currentUser.id) throw new UnauthorizedException();

    const user = await this.usersService.lock(currentUser.id);
    const isValidPassword = await this.authService.isValidPassword(user, password);
    if (!isValidPassword) {
      throw new UnauthorizedException('wrongPassword');
    }

    const usersGroups = await this.userGroupsService.find({
      where: { userId: user.id },
    });
    const groups = await Promise.all(
      usersGroups.map((ug) => this.groupsService.findOne(ug.groupId)),
    );
    const admins = await Promise.all(
      groups.map((g) => this.userGroupsService.findAllAdminsOfGroup(g)),
    );

    const deletedUserId = await this.usersService.delete(user);

    const sid = ((context as any).req as Request).cookies[SID_COOKIE_NAME];
    await this.authService.logout(sid, (context as any).res as Response, user);

    // Send an email to group admins
    await Promise.all(
      admins.map((adminsOfGroup, index) => {
        const group = groups[index];
        return this.mailsService.createBufferedJsonMail(
          'aMemberOfYourGroupDeletedHisAccount.twig',
          {
            userName: formatUserName(currentUser),
            groupName: group.name,
            groupId: group.id,
          },
          `Un membre de votre groupe vient de supprimer son compte.`,
          adminsOfGroup,
        );
      }),
    );

    return deletedUserId;
  }

  /**
   * HELPERS
   */
  private toNotifications(user: UserEntity): UserNotifications {
    return {
      hasEmailNotif4h: userHasEmailNotif4h(user),
      hasEmailNotif24h: userHasEmailNotif24h(user),
      hasEmailNotifOuverture: userHasEmailNotifOuverture(user),
    };
  }

  private toControlKeyUser(user: UserEntity): ControlKeyUser {
    const { id, firstName, lastName, email, email2, firstName2, lastName2 } = user;
    return {
      id,
      firstName,
      lastName,
      email,
      email2,
      firstName2,
      lastName2,
      notifications: this.toNotifications(user),
    };
  }
}
