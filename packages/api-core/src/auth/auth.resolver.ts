import { ForbiddenException, UnauthorizedException, UseGuards } from '@nestjs/common';
import {
  Args,
  Context,
  GqlExecutionContext,
  GraphQLExecutionContext,
  Int,
  Mutation,
  Query,
  Resolver,
} from '@nestjs/graphql';
import {
  addressSchemaNotRequired,
  loginSchema,
  phoneSchema,
  userRegistrationSchema,
} from 'camap-common';
import { Request, Response } from 'express';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MaybeCurrentUser } from '../common/decorators/maybe-current-user.decorator';
import { GqlAuthGuard } from '../common/guards/gql-auth.guard';
import { MaybeAuthGuard } from '../common/guards/maybe-auth.guard';
import { getInvitationKey } from '../common/utils';
import { UserGroupsService } from '../groups/services/user-groups.service';
import { CryptoService } from '../tools/crypto.service';
import { UserEntity } from '../users/models/user.entity';
import { User } from '../users/types/user.type';
import { UsersService } from '../users/users.service';
import {
  AuthService,
  SID_COOKIE_NAME,
  UserWrappedWithCookies,
} from './auth.service';
import { LoginInput } from './dto/login.input';
import { RegisterInput } from './dto/register.input';

@Resolver(() => User)
export class AuthResolver {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
    private readonly userGroupsService: UserGroupsService,
    private readonly cryptoService: CryptoService,
  ) {}

  /** */
  // not transactional: failed attempts must be recorded (see AuthService.loginWithAttemptLimit)
  @Mutation(() => User)
  async login(
    @Args('input') input: LoginInput,
    @Context() context: GraphQLExecutionContext,
  ) {
    await loginSchema.validate(input);

    const userAndCookies = await this.authService.loginWithAttemptLimit(
      input.email,
      input.password,
      input.sid,
    );
    return this.setCookieHeaderAndReturnUser(context, userAndCookies, input.sid);
  }

  /** @deprecated failed logins are now counted by the server: kept for older clients */
  @Mutation(() => Int, {
    deprecationReason: 'Failed logins are counted by the server',
  })
  async recordBadLogin() {
    return 0;
  }

  @Transactional()
  @Mutation(() => User)
  async register(
    @Args('input') input: RegisterInput,
    @Context() context: GraphQLExecutionContext,
  ) {
    let validationSchema = userRegistrationSchema;
    if (input.phone) validationSchema = validationSchema.concat(phoneSchema);
    if (input.zipCode || input.address1 || input.city)
      validationSchema = validationSchema.concat(addressSchemaNotRequired);
    await validationSchema.validate(input);

    const { invitedGroupId, invitedUserEmail, invitationKey } = input;
    if (
      invitedGroupId &&
      (!invitedUserEmail ||
        invitationKey !== getInvitationKey(this.cryptoService, invitedUserEmail, invitedGroupId))
    ) {
      throw new ForbiddenException('Invalid invitation');
    }

    const userAndCookies = await this.authService.registerAndLogin(
      input.email,
      input.password,
      input.firstName,
      input.lastName,
      input.sid,
      input.phone,
      input.address1,
      input.zipCode,
      input.city,
      input.email2,
      input.firstName2,
      input.lastName2,
      input.phone2,
    );

    if (invitedGroupId) {
      await this.userGroupsService.create(
        userAndCookies.user.id,
        invitedGroupId,
      );
    }

    return this.setCookieHeaderAndReturnUser(context, userAndCookies, input.sid);
  }

  @Mutation(() => Int, { nullable: true })
  @UseGuards(MaybeAuthGuard)
  async logout(
    @Context() context: GqlExecutionContext,
    @MaybeCurrentUser() currentUser?: UserEntity,
  ) {
    const sid = ((context as any).req as Request).cookies[SID_COOKIE_NAME];

    await this.authService.logout(
      sid,
      (context as any).res as Response,
      currentUser,
    );

    return currentUser?.id;
  }

  @Transactional()
  @Mutation(() => User)
  @UseGuards(GqlAuthGuard)
  async loginAs(
    @Args('userId', { type: () => Int }) userId: number,
    @CurrentUser() currentUser: UserEntity,
    @Context() context: GraphQLExecutionContext,
    @Args('groupId', { type: () => Int, nullable: true }) groupId?: number,
  ) {
    const user = await this.usersService.findOne(userId);
    if (!user) throw new UnauthorizedException();

    if (!currentUser.isSuperAdmin()) {
      // L'administrateur du groupe ne peut se connecter qu'au compte d'un membre de ce groupe
      if (!groupId || !(await this.userGroupsService.isGroupAdmin(currentUser, groupId)))
        throw new UnauthorizedException();
      if (!(await this.userGroupsService.get(user, groupId)))
        throw new UnauthorizedException();
      if (user.isSuperAdmin()) throw new UnauthorizedException();
      const numberOfGroupThisUserIsMemberOf = await this.userGroupsService.count({
        where: {
          userId,
        },
      });
      if (numberOfGroupThisUserIsMemberOf > 1) throw new UnauthorizedException();
    }

    const userAndCookies = await this.authService.wrapUserWithJwt(user);

    return this.setCookieHeaderAndReturnUser(context, userAndCookies);
  }

  @Transactional()
  @Query(() => Boolean)
  async isEmailRegistered(@Args('email') email: string) {
    const existingUser = await this.usersService.findOneByEmail(email);
    return !!existingUser;
  }

  /**
   * HELPERS
   */
  private setCookieHeaderAndReturnUser(
    context: GraphQLExecutionContext,
    userAndCookies?: UserWrappedWithCookies,
    sid?: string,
  ): Pick<UserEntity, 'id' | 'email'> {
    if (!userAndCookies) {
      throw new UnauthorizedException();
    }

    const cookies = [
      userAndCookies.cookies.withAccessToken,
      userAndCookies.cookies.withRefreshToken,
    ];
    if (sid) {
      cookies.push(this.authService.getAuthSidCookie(sid));
    }
    ((context as any).res as Response).setHeader('Set-Cookie', cookies);

    return userAndCookies.user;
  }
}
