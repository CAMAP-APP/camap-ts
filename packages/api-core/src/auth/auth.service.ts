import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Response } from 'express';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { setFlag } from '../common/haxeCompat';
import { CryptoService } from '../tools/crypto.service';
import { VariableNames, VariableService } from '../tools/variable.service';
import { UserFlags } from '../users/models/user-flags';
import { UserEntity } from '../users/models/user.entity';
import { UsersService } from '../users/users.service';
import {
  getBlockingDelayReachedAt,
  LoginAttemptService,
} from './login-attempt.service';
import { SessionService } from './session.service';
import TokenPayload from './tokenPayload.interface';

export const AUTHENTICATION_COOKIE_NAME = 'Authentication';
export const REFRESH_COOKIE_NAME = 'Refresh';
export const SID_COOKIE_NAME = 'Auth_sid';

export type UserWrappedWithCookies = {
  user: Pick<UserEntity, 'id' | 'email'>;
  cookies: {
    withAccessToken: string;
    withRefreshToken?: string;
  };
};

@Injectable()
export class AuthService {
  private readonly loginAttemptsLogger = new Logger('LoginAttempts');

  constructor(
    private readonly configService: ConfigService,
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly variableService: VariableService,
    private readonly sessionService: SessionService,
    private readonly cryptoService: CryptoService,
    private readonly loginAttemptService: LoginAttemptService,
  ) {}

  /**
   * Login with a limit of attempts per account (see LoginAttemptService).
   * Not transactional: the attempt must be recorded even if the login fails.
   */
  async loginWithAttemptLimit(
    email: string,
    password: string,
    sid: string,
  ): Promise<UserWrappedWithCookies> {
    const reservation = await this.loginAttemptService.reserveAttempt(email);
    if (!reservation.allowed) {
      this.loginAttemptsLogger.warn(
        `event=login-refused account=${await this.getAccountLogId(email)} attempts=${reservation.attempts}`,
      );
      throw new UnauthorizedException('bruteForce');
    }

    try {
      const userAndCookies = await this.login(email, password, sid);
      await this.loginAttemptService.clearAttempts(email);
      return userAndCookies;
    } catch (error) {
      await this.logBlockingIfReached(email, reservation.attempts);
      throw error;
    }
  }

  /** Log when a failed attempt blocks the account (once per threshold) */
  private async logBlockingIfReached(email: string, attempts: number) {
    const delayInSeconds = getBlockingDelayReachedAt(attempts);
    if (delayInSeconds === undefined) return;

    this.loginAttemptsLogger.warn(
      `event=login-blocked account=${await this.getAccountLogId(email)} attempts=${attempts} wait=${delayInSeconds}s`,
    );
  }

  /** Identify an account in logs without writing the email: user id, or start of the email hash */
  private async getAccountLogId(email: string): Promise<string> {
    const user = await this.usersService.findOneByEmail(email);
    if (user) return `user:${user.id}`;

    const emailHash = this.cryptoService.hashToken(email.trim().toLowerCase());
    return `unknown:${emailHash.slice(0, 12)}`;
  }

  @Transactional()
  async login(
    email: string,
    password: string,
    sid: string,
  ): Promise<UserWrappedWithCookies> {
    // same error for an unknown email and a wrong password: do not reveal which accounts exist
    const user = await this.usersService.findOneByEmail(email, true);
    if (!user) throw new UnauthorizedException('wrongCredentials');

    const isValidPassword = await this.isValidPassword(user, password);
    if (!isValidPassword) {
      throw new UnauthorizedException('wrongCredentials');
    }

    // Update user
    const newLdate = new Date();
    await this.usersService.update({
      id: user.id,
      ldate: newLdate,
    });

    // Update Haxe's session
    let session = await this.sessionService.getBySid(sid);
    if (!session) {
      throw new UnauthorizedException(`Session not found with sid ${sid}`);
    }
    session.uid = user.id;
    session.lastTime = newLdate;
    // TODO ?session.sdata.whichUser = (email == user.email) ? 0 : 1;
    await this.sessionService.update(session);

    return this.wrapUserWithJwt(user);
  }

  @Transactional()
  async register(
    email: string,
    password: string,
    firstName: string,
    lastName: string,
    phone?: string,
    address1?: string,
    zipCode?: string,
    city?: string,
    email2?: string,
    firstName2?: string,
    lastName2?: string,
    phone2?: string,
  ): Promise<UserEntity> {
    let existingUser = await this.usersService.findOneByEmail(email);
    if (existingUser) {
      throw new UnauthorizedException('emailAlreadyRegistered');
    }

    const user = new UserEntity();
    user.email = email;
    user.firstName = firstName;
    user.lastName = lastName;
    user.phone = phone;
    user.address1 = address1;
    user.zipCode = zipCode;
    user.city = city;
    user.email2 = email2 !== email ? email2 : undefined;
    user.firstName2 = firstName2;
    user.lastName2 = lastName2;
    user.phone2 = phone2;
    // legacy MD5 hash no longer stored: bcrypt only
    user.pass = '';
    user.pass2 = await this.hashPasswordWithBcrypt(password);
    user.flags = setFlag(UserFlags.HasEmailNotif24h, user.flags);
    user.lang = 'fr';

    return this.usersService.create(user);
  }

  @Transactional()
  async registerAndLogin(
    email: string,
    password: string,
    firstName: string,
    lastName: string,
    sid: string,
    phone?: string,
    address1?: string,
    zipCode?: string,
    city?: string,
    email2?: string,
    firstName2?: string,
    lastName2?: string,
    phone2?: string,
  ): Promise<UserWrappedWithCookies> {
    const user = await this.register(
      email,
      password,
      firstName,
      lastName,
      phone,
      address1,
      zipCode,
      city,
      email2,
      firstName2,
      lastName2,
      phone2,
    );

    return this.login(user.email, password, sid);
  }

  getPayloadFromToken(
    token: string,
    isRefreshToken = false,
  ): TokenPayload | undefined {
    try {
      return this.jwtService.verify<TokenPayload>(token, {
        secret: this.configService.get(
          isRefreshToken
            ? 'JWT_REFRESH_TOKEN_SECRET'
            : 'JWT_ACCESS_TOKEN_SECRET',
        ),
      });
    } catch {
      return;
    }
  }

  @Transactional()
  async logout(sid: string, response: Response, currentUser?: UserEntity) {
    const promises: Promise<any>[] = [this.sessionService.delete(sid)];
    if (currentUser) {
      promises.push(this.usersService.removeRefreshToken(currentUser.id));
    }
    await Promise.all(promises);

    response.setHeader('Set-Cookie', this.getCookiesForLogOut());
  }

  /**
   * Cookies that expire the authentication cookies, set with the same attributes
   * as at login (Path and Domain), plus their host-only variants
   */
  getCookiesForLogOut(): string[] {
    const cookieNames = [
      AUTHENTICATION_COOKIE_NAME,
      REFRESH_COOKIE_NAME,
      SID_COOKIE_NAME,
    ];
    return [
      ...cookieNames.map(
        (name) =>
          `${name}=; ${
            process.env.NODE_ENV !== 'development' ? 'HttpOnly;' : ''
          } Path=/; Max-Age=0; ${this.getDomainProperty()}`,
      ),
      ...this.getExpiredHostOnlyCookies(cookieNames),
    ];
  }

  /**
   * Cookies written when the guard renews the tokens: same attributes as at login
   * (Max-Age in seconds, Domain). The host-only cookies of the same names, written
   * by the guard before this fix, are expired: the browser would otherwise send
   * an outdated refresh token alongside the current one.
   */
  getCookiesForTokenRenewal(accessToken: string, refreshToken: string): string[] {
    return [
      this.buildAccessTokenCookie(accessToken),
      this.buildRefreshTokenCookie(refreshToken),
      ...this.getExpiredHostOnlyCookies([
        AUTHENTICATION_COOKIE_NAME,
        REFRESH_COOKIE_NAME,
      ]),
    ];
  }

  /**
   * Expire host-only cookies (without Domain). Without a Domain property
   * (development), they are the regular cookies: nothing to expire.
   */
  private getExpiredHostOnlyCookies(cookieNames: string[]): string[] {
    if (!this.getDomainProperty()) return [];

    return cookieNames.map((name) => `${name}=; HttpOnly; Path=/; Max-Age=0`);
  }

  async wrapUserWithJwt(
    user: Pick<UserEntity, 'id' | 'email'>,
    refresh = true,
  ): Promise<UserWrappedWithCookies> {
    const cookies: {
      withAccessToken: string;
      withRefreshToken?: string;
    } = {
      withAccessToken: this.getCookieWithJwtAccessToken(user),
    };
    if (refresh) {
      cookies.withRefreshToken = await this.getCookieWithJwtRefreshToken(user);
    }
    return {
      user,
      cookies,
    };
  }

  getAccessToken(user: Pick<UserEntity, 'id' | 'email'>) {
    const payload: TokenPayload = { email: user.email, id: user.id };
    return this.jwtService.sign(payload, {
      secret: this.configService.get('JWT_ACCESS_TOKEN_SECRET'),
      expiresIn: `${this.configService.get(
        'JWT_ACCESS_TOKEN_EXPIRATION_TIME',
      )}s`,
    });
  }

  getCookieWithJwtAccessToken(
    user: Pick<UserEntity, 'id' | 'email'>,
    accessToken?: string,
  ) {
    return this.buildAccessTokenCookie(accessToken || this.getAccessToken(user));
  }

  private buildAccessTokenCookie(accessToken: string): string {
    return `${AUTHENTICATION_COOKIE_NAME}=${accessToken}; ${
      process.env.NODE_ENV !== 'development' ? 'HttpOnly;' : ''
    } Path=/; Max-Age=${this.configService.get(
      'JWT_ACCESS_TOKEN_EXPIRATION_TIME',
    )}; ${this.getDomainProperty()}`;
  }

  @Transactional()
  async getRefreshTokenAndSaveItInUser(user: Pick<UserEntity, 'id' | 'email'>) {
    const payload: TokenPayload = { email: user.email, id: user.id };
    const token = this.jwtService.sign(payload, {
      secret: this.configService.get('JWT_REFRESH_TOKEN_SECRET'),
      expiresIn: `${this.configService.get(
        'JWT_REFRESH_TOKEN_EXPIRATION_TIME',
      )}s`,
    });
    await this.usersService.setCurrentRefreshToken(token, user.id);
    return token;
  }

  @Transactional()
  async getCookieWithJwtRefreshToken(
    user: Pick<UserEntity, 'id' | 'email'>,
    refreshToken?: string,
  ) {
    const token =
      refreshToken || (await this.getRefreshTokenAndSaveItInUser(user));
    return this.buildRefreshTokenCookie(token);
  }

  private buildRefreshTokenCookie(refreshToken: string): string {
    return `${REFRESH_COOKIE_NAME}=${refreshToken}; ${
      process.env.NODE_ENV !== 'development' ? 'HttpOnly;' : ''
    } Path=/; Max-Age=${this.configService.get(
      'JWT_REFRESH_TOKEN_EXPIRATION_TIME',
    )}; ${this.getDomainProperty()}`;
  }

  getAuthSidCookie(sid: string) {
    return `${SID_COOKIE_NAME}=${sid}; ${
      process.env.NODE_ENV !== 'development' ? 'HttpOnly;' : ''
    } Path=/; Max-Age=${this.configService.get(
      'JWT_REFRESH_TOKEN_EXPIRATION_TIME',
    )}; ${this.getDomainProperty()}`;
  }

  hashPasswordWithMD5(password: string): string {
    return this.cryptoService.md5(password);
  }

  async hashPasswordWithBcrypt(password: string): Promise<string> {
    return this.cryptoService.bcrypt(password);
  }

  @Transactional()
  async isValidPassword(
    user: Pick<UserEntity, 'id' | 'pass' | 'pass2'>,
    plainTextPassword: string,
  ): Promise<boolean> {
    // First, check the Bcrypt password
    const isBcryptPasswordMatching =
      user.pass2 != '' &&
      user.pass2 != null &&
      (await this.cryptoService.bcryptCompare(plainTextPassword, user.pass2));

    if (isBcryptPasswordMatching) {
      if (this.cryptoService.bcryptNeedsRehash(user.pass2)) {
        await this.usersService.update({
          id: user.id,
          pass2: await this.hashPasswordWithBcrypt(plainTextPassword),
        });
      }
      return true;
    }

    // Then, check the legacy md5 password
    const hasMD5Password = user.pass != '' && user.pass != null;
    const isMD5PasswordMatching =
      hasMD5Password &&
      this.hashPasswordWithMD5(plainTextPassword) === user.pass;

    if (!isMD5PasswordMatching) return false;

    // MD5 password is correct: store it with Bcrypt and drop the MD5 hash
    const pass2 = await this.hashPasswordWithBcrypt(plainTextPassword);
    await this.usersService.update({
      id: user.id,
      pass: '',
      pass2,
    });

    return true;
  }

  private getDomainProperty = () => {
    if (process.env.NODE_ENV === 'development') return '';

    let host = this.configService.get('CAMAP_HOST');
    if (host?.startsWith('https://')) {
      host = host.slice(8);
    }

    return `Domain=${host}`;
  };
}