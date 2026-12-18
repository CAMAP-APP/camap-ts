import { ExecutionContext } from '@nestjs/common';
import { Request, Response } from 'express';

import {
  AUTHENTICATION_COOKIE_NAME,
  AuthService,
  REFRESH_COOKIE_NAME,
} from '../../auth/auth.service';
import { SessionService } from '../../auth/session.service';
import { UsersService } from '../../users/users.service';
import { GqlAuthAbstractGuard } from './gql-auth-abstract-guard';

const RENEWAL_COOKIES = ['Authentication=new-access', 'Refresh=new-refresh'];

describe('GqlAuthAbstractGuard', () => {
  const user = { id: 1, email: 'email@alilo.fr' };

  const mockAuthService = {
    getPayloadFromToken: jest.fn(),
    getAccessToken: jest.fn().mockReturnValue('new-access'),
    getRefreshTokenAndSaveItInUser: jest.fn().mockResolvedValue('new-refresh'),
    getCookiesForTokenRenewal: jest.fn().mockReturnValue(RENEWAL_COOKIES),
    getCookiesForLogOut: jest.fn(),
  };
  const mockUsersService = {
    getUserIfRefreshTokenMatches: jest.fn(),
    removeRefreshToken: jest.fn(),
  };
  const mockSessionService = { getBySid: jest.fn(), delete: jest.fn() };

  const createGuard = () => {
    const Guard = GqlAuthAbstractGuard('jwt');
    const guard = new Guard(
      mockAuthService as unknown as AuthService,
      mockUsersService as unknown as UsersService,
      mockSessionService as unknown as SessionService,
    );
    // passport n'est pas testé ici : on vérifie seulement le renouvellement des jetons
    jest
      .spyOn(guard as unknown as { activate: () => Promise<boolean> }, 'activate')
      .mockResolvedValue(true);
    return guard;
  };

  const createContext = (request: Request, response: Response) =>
    ({
      getType: () => 'http',
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it(`If the access token has expired and the refresh token matches,
      Should write the cookies built by AuthService (same attributes as at login)`, async () => {
    mockAuthService.getPayloadFromToken.mockReturnValueOnce({ id: user.id });
    mockUsersService.getUserIfRefreshTokenMatches.mockResolvedValueOnce(user);
    const request = {
      cookies: { [REFRESH_COOKIE_NAME]: 'old-refresh' },
    } as unknown as Request;
    const response = {
      headersSent: false,
      append: jest.fn(),
      cookie: jest.fn(),
    } as unknown as Response;

    const result = await createGuard().canActivate(
      createContext(request, response),
    );

    expect(result).toBe(true);
    expect(mockAuthService.getCookiesForTokenRenewal).toHaveBeenCalledWith(
      'new-access',
      'new-refresh',
    );
    expect(response.append).toHaveBeenCalledWith('Set-Cookie', RENEWAL_COOKIES);
    expect(response.cookie).not.toHaveBeenCalled();
    expect(request.cookies[AUTHENTICATION_COOKIE_NAME]).toBe('new-access');
    expect(request.cookies[REFRESH_COOKIE_NAME]).toBe('new-refresh');
  });

  it('If the refresh token does not match, Should not renew the tokens', async () => {
    mockAuthService.getPayloadFromToken.mockReturnValueOnce({ id: user.id });
    mockUsersService.getUserIfRefreshTokenMatches.mockResolvedValueOnce(
      undefined,
    );
    const request = {
      cookies: { [REFRESH_COOKIE_NAME]: 'outdated-refresh' },
    } as unknown as Request;
    const response = {
      headersSent: false,
      append: jest.fn(),
    } as unknown as Response;

    const result = await createGuard().canActivate(
      createContext(request, response),
    );

    expect(result).toBe(false);
    expect(mockAuthService.getRefreshTokenAndSaveItInUser).not.toHaveBeenCalled();
    expect(mockAuthService.getCookiesForTokenRenewal).not.toHaveBeenCalled();
  });
});
