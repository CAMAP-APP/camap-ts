import { AuthService } from '../src/auth/auth.service';
import { UsersService } from '../src/users/users.service';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

describe('Register (e2e)', () => {
  let helper: TestContextHelper;
  let authService: AuthService;
  let usersService: UsersService;

  beforeAll(async () => {
    helper = await initTestApp();
    authService = helper.app.get(AuthService);
    usersService = helper.app.get(UsersService);
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  it('Should create a user with a bcrypt hash only', async () => {
    const created = await authService.register(
      'register-1@test.fr',
      'Un mot de passe solide',
      'Jeanne',
      'Martin',
      '',
    );

    const user = await usersService.findOneByEmail('register-1@test.fr');
    expect(user?.id).toBe(created.id);
    expect(user?.pass).toBe('');
    expect(user?.pass2).toMatch(/^\$2[aby]\$/);
    expect(await authService.isValidPassword(user, 'Un mot de passe solide')).toBe(true);
  });
});
