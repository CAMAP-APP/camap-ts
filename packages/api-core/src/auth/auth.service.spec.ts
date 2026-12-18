import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { CryptoService } from '../tools/crypto.service';
import { VariableService } from '../tools/variable.service';
import { UserEntity } from '../users/models/user.entity';
import { UsersService } from '../users/users.service';
import {
  AUTHENTICATION_COOKIE_NAME,
  AuthService,
  REFRESH_COOKIE_NAME,
  SID_COOKIE_NAME,
} from './auth.service';
import { LoginAttemptService } from './login-attempt.service';
import { SessionService } from './session.service';

// should be place somewhere else to be available to all tests?
jest.mock('typeorm-transactional-cls-hooked', () => ({
  Transactional: () => () => ({}),
  BaseRepository: class {},
}));

const CAMAP_KEY = 'md5key';
const CAMAP_HOST = 'https://camap.example.org';

const JWT_ACCESS_TOKEN_EXPIRATION_TIME = 10;
const JWT_REFRESH_TOKEN_EXPIRATION_TIME = 100;

const MOCK_USER = {
  id: 1,
};

describe('AuthService', () => {
  let service: AuthService;

  const mockUserService = {
    findOneByEmail: () => {
      return MOCK_USER;
    },
    update: jest.fn(),
    create: (u: UserEntity) => u,
    setCurrentRefreshToken: jest.fn(),
  };

  const mockLoginAttemptService = {
    reserveAttempt: jest.fn(),
    clearAttempts: jest.fn(),
  };

  const mockSessionService = {
    getBySid: jest.fn(),
    update: jest.fn(),
  };

  const mockJwtService = {
    sign: jest.fn(),
  };

  const mockVariableService = {
    getInt: () => 1,
  };

  const mockCryptoService = {
    bcryptCompare: jest.fn(),
    bcryptNeedsRehash: jest.fn().mockReturnValue(false),
    md5: (s: string) => s,
    bcrypt: (s: string) => s,
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => {
              if (key === 'CAMAP_KEY') return CAMAP_KEY;
              if (key === 'CAMAP_HOST') return CAMAP_HOST;
              if (key === 'JWT_ACCESS_TOKEN_EXPIRATION_TIME')
                return JWT_ACCESS_TOKEN_EXPIRATION_TIME;
              if (key === 'JWT_REFRESH_TOKEN_EXPIRATION_TIME')
                return JWT_REFRESH_TOKEN_EXPIRATION_TIME;
            },
          },
        },
        { provide: UsersService, useValue: mockUserService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: LoginAttemptService, useValue: mockLoginAttemptService },
        { provide: VariableService, useValue: mockVariableService },
        { provide: SessionService, useValue: mockSessionService },
        { provide: CryptoService, useValue: mockCryptoService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('login', () => {
    it('If user is not found, should throw error', async () => {
      jest
        .spyOn(mockUserService, 'findOneByEmail')
        .mockResolvedValueOnce(undefined as never);

      await expect(
        service.login('email@alilo.fr', 'password', 'sid'),
      ).rejects.toThrow('wrongCredentials');
    });

    it(`If password is correct, 
        Should update session and return updated user and cookie`, async () => {
      const mockJwtAccessToken = 'jwttoken';
      const mockJwtRefreshToken = 'wtrefreshtoken';
      jest.spyOn(service, 'isValidPassword').mockResolvedValueOnce(true);
      jest.spyOn(mockSessionService, 'getBySid').mockResolvedValueOnce({});
      jest.spyOn(mockJwtService, 'sign').mockReturnValueOnce(mockJwtAccessToken);
      jest.spyOn(mockJwtService, 'sign').mockReturnValueOnce(mockJwtRefreshToken);
      const dateSpy = jest.spyOn(global, 'Date');

      const result = await service.login(
        'email@alilo.fr',
        'password',
        'sid',
      );
      const date = dateSpy.mock.instances[0];

      expect(mockSessionService.update).toHaveBeenCalledTimes(1);
      expect(mockSessionService.update).toHaveBeenCalledWith({
        uid: 1,
        lastTime: date,
      });

      expect(mockUserService.update).toHaveBeenCalledWith({
        id: 1,
        ldate: date,
      });
      expect(result.user).toEqual({ id: MOCK_USER.id });
      expect(mockUserService.setCurrentRefreshToken).toHaveBeenCalled();
      expect(result.cookies.withAccessToken).toBe(
        `${AUTHENTICATION_COOKIE_NAME}=${mockJwtAccessToken}; HttpOnly; Path=/; Max-Age=${JWT_ACCESS_TOKEN_EXPIRATION_TIME}; Domain=camap.example.org`,
      );
      expect(result.cookies.withRefreshToken).toBe(
        `${REFRESH_COOKIE_NAME}=${mockJwtRefreshToken}; HttpOnly; Path=/; Max-Age=${JWT_REFRESH_TOKEN_EXPIRATION_TIME}; Domain=camap.example.org`,
      );
    });

    it('If password is wrong, should throw the same error as an unknown email', async () => {
      await expect(
        service.login('email@alilo.fr', 'password', 'sid'),
      ).rejects.toThrow('wrongCredentials');
    });
  });

  describe('loginWithAttemptLimit', () => {
    it('If the account is blocked, should throw without checking the password', async () => {
      mockLoginAttemptService.reserveAttempt.mockResolvedValueOnce({
        allowed: false,
        attempts: 7,
      });
      const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
      const isValidPasswordSpy = jest.spyOn(service, 'isValidPassword');

      await expect(
        service.loginWithAttemptLimit('email@alilo.fr', 'password', 'sid'),
      ).rejects.toThrow('bruteForce');
      expect(isValidPasswordSpy).not.toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalledWith(
        'event=login-refused account=user:1 attempts=7',
      );
    });

    it('If the login fails, should keep the attempt counted', async () => {
      mockLoginAttemptService.reserveAttempt.mockResolvedValueOnce({
        allowed: true,
        attempts: 2,
      });
      const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();

      await expect(
        service.loginWithAttemptLimit('email@alilo.fr', 'password', 'sid'),
      ).rejects.toThrow('wrongCredentials');
      expect(mockLoginAttemptService.clearAttempts).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('If a failed login reaches a threshold, should log the blocking', async () => {
      mockLoginAttemptService.reserveAttempt.mockResolvedValueOnce({
        allowed: true,
        attempts: 5,
      });
      const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();

      await expect(
        service.loginWithAttemptLimit('email@alilo.fr', 'password', 'sid'),
      ).rejects.toThrow('wrongCredentials');
      expect(warnSpy).toHaveBeenCalledWith(
        'event=login-blocked account=user:1 attempts=5 wait=300s',
      );
    });

    it('If the login succeeds, should reset the attempts', async () => {
      const mockLoginResult = {
        user: MOCK_USER as UserEntity,
        cookies: { withAccessToken: '' },
      };
      mockLoginAttemptService.reserveAttempt.mockResolvedValueOnce({
        allowed: true,
        attempts: 1,
      });
      jest.spyOn(service, 'login').mockResolvedValueOnce(mockLoginResult);

      await expect(
        service.loginWithAttemptLimit('email@alilo.fr', 'password', 'sid'),
      ).resolves.toEqual(mockLoginResult);
      expect(mockLoginAttemptService.clearAttempts).toHaveBeenCalledWith(
        'email@alilo.fr',
      );
    });
  });

  describe('registerAndLogin', () => {
    it('If a user with this email already exists, should throw an error', async () => {
      await expect(
        service.registerAndLogin(
          'email@alilo.fr',
          'password',
          'firstname',
          'lastname',
          'sid',
        ),
      ).rejects.toThrow('emailAlreadyRegistered');
    });

    it(`If there is no user with this email,
        Should create a user and login`, async () => {
      jest
        .spyOn(mockUserService, 'findOneByEmail')
        .mockResolvedValueOnce(undefined as never);
      const mockLoginResult = {
        user: MOCK_USER as UserEntity,
        cookies: { withAccessToken: '' },
      };
      jest.spyOn(service, 'login').mockResolvedValueOnce(mockLoginResult);

      const userCreationSpy = jest.spyOn(mockUserService, 'create');

      const email = 'email@alilo.fr';
      const firstName = 'firstname';
      const lastName = 'lastname';

      const result = await service.registerAndLogin(
        email,
        'password',
        firstName,
        lastName,
        'sid',
      );

      const createdUser: UserEntity = userCreationSpy.mock.results[0].value;

      expect(result).toEqual(mockLoginResult);

      expect(createdUser.email).toEqual(email);
      expect(createdUser.firstName).toEqual(firstName);
      expect(createdUser.lastName).toEqual(lastName);
      expect(createdUser.pass).toEqual('');
      expect(createdUser.pass2).toBeTruthy();
    });
  });

  describe('isValidPassword', () => {
    it('If bcrypt password is correct, should return true', async () => {
      const mockPassword = 'password';
      const bcryptEncryptedPassword = await service.hashPasswordWithBcrypt(
        mockPassword,
      );
      jest
        .spyOn(mockCryptoService, 'bcryptCompare')
        .mockResolvedValueOnce(Promise.resolve(true));

      const result = await service.isValidPassword(
        { pass2: bcryptEncryptedPassword } as UserEntity,
        mockPassword,
      );

      expect(result).toBe(true);
      expect(mockUserService.update).not.toHaveBeenCalled();
    });

    it(`If bcrypt password is correct but hashed with an old cost,
        Should return true and rehash it`, async () => {
      jest
        .spyOn(mockCryptoService, 'bcryptCompare')
        .mockResolvedValueOnce(Promise.resolve(true));
      mockCryptoService.bcryptNeedsRehash.mockReturnValueOnce(true);

      const result = await service.isValidPassword(
        { pass2: 'oldCostHash', id: 1 } as UserEntity,
        'password',
      );

      expect(result).toBe(true);
      expect(mockUserService.update).toHaveBeenCalledWith({
        id: 1,
        pass2: 'password',
      });
    });

    it(`If the bcrypt password is not correct but the MD5 password is correct,
        Should return true, set the bcrypt password and clear the MD5 password`, async () => {
      const mockPassword = 'password';
      const md5EncryptedPassword = service.hashPasswordWithMD5(mockPassword);
      const bcryptPasswordSpy = jest.spyOn(service, 'hashPasswordWithBcrypt');
      jest
        .spyOn(mockCryptoService, 'bcryptCompare')
        .mockResolvedValueOnce(Promise.resolve(false));

      const result = await service.isValidPassword(
        { pass: md5EncryptedPassword, id: 1 } as UserEntity,
        mockPassword,
      );

      expect(result).toBe(true);

      const bcryptEncryptedPassword =
        await bcryptPasswordSpy.mock.results[0].value;

      expect(mockUserService.update).toHaveBeenCalledWith({
        id: 1,
        pass: '',
        pass2: bcryptEncryptedPassword,
      });
    });

    it(`If there is neither a bcrypt nor an MD5 password,
       Should return false`, async () => {
      const result = await service.isValidPassword(
        { pass2: '', pass: '', id: 1 } as UserEntity,
        '',
      );

      expect(result).toBe(false);
    });

    it(`If both the bcrypt password and the MD5 password are not correct,
       Should return false`, async () => {
      jest
        .spyOn(mockCryptoService, 'bcryptCompare')
        .mockResolvedValueOnce(Promise.resolve(false));

      const result = await service.isValidPassword(
        { pass2: 'wrong', pass: 'alsoWrong' } as UserEntity,
        'mockPassword',
      );

      expect(result).toBe(false);
    });
  });
  describe('getCookiesForTokenRenewal', () => {
    it(`Should write the cookies like at login (Max-Age in seconds, Domain)
        and expire the host-only cookies of the same names`, () => {
      expect(service.getCookiesForTokenRenewal('access', 'refresh')).toEqual([
        `${AUTHENTICATION_COOKIE_NAME}=access; HttpOnly; Path=/; Max-Age=${JWT_ACCESS_TOKEN_EXPIRATION_TIME}; Domain=camap.example.org`,
        `${REFRESH_COOKIE_NAME}=refresh; HttpOnly; Path=/; Max-Age=${JWT_REFRESH_TOKEN_EXPIRATION_TIME}; Domain=camap.example.org`,
        `${AUTHENTICATION_COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0`,
        `${REFRESH_COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0`,
      ]);
    });
  });

  describe('getCookiesForLogOut', () => {
    it('Should expire the cookies with and without Domain', () => {
      expect(service.getCookiesForLogOut()).toEqual([
        `${AUTHENTICATION_COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; Domain=camap.example.org`,
        `${REFRESH_COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; Domain=camap.example.org`,
        `${SID_COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; Domain=camap.example.org`,
        `${AUTHENTICATION_COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0`,
        `${REFRESH_COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0`,
        `${SID_COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0`,
      ]);
    });
  });
});
