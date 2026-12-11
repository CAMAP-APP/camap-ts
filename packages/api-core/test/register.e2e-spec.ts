import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthService } from '../src/auth/auth.service';
import { UserEntity } from '../src/users/models/user.entity';
import { UsersService } from '../src/users/users.service';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

/**
 * `User.pass` (legacy MD5) is NOT NULL and '' means "no MD5 hash".
 * The test database is not in strict mode: MySQL silently turns NULL into '' on UPDATE,
 * so the values sent to TypeORM are checked too.
 */
describe('Register (e2e)', () => {
  let helper: TestContextHelper;
  let authService: AuthService;
  let usersService: UsersService;
  let usersRepo: Repository<UserEntity>;

  beforeAll(async () => {
    helper = await initTestApp();
    authService = helper.app.get(AuthService);
    usersService = helper.app.get(UsersService);
    usersRepo = helper.app.get(getRepositoryToken(UserEntity));
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  afterEach(() => {
    jest.restoreAllMocks();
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

  it('Should replace a legacy MD5 hash by a bcrypt hash and keep pass as an empty string', async () => {
    const created = await authService.register(
      'register-2@test.fr',
      'Ancien mot de passe',
      'Paul',
      'Durand',
    );
    // legacy account: MD5 hash only (as written by camap-hx when a password is reset)
    await usersRepo.update(created.id, {
      pass: authService.hashPasswordWithMD5('Ancien mot de passe'),
      pass2: '',
    });
    const save = jest.spyOn(usersRepo, 'save');

    const legacyUser = await usersService.findOneByEmail('register-2@test.fr');
    expect(await authService.isValidPassword(legacyUser, 'Ancien mot de passe')).toBe(true);

    const savedPasses = save.mock.calls.map(([entity]) => (entity as Partial<UserEntity>).pass);
    expect(savedPasses).toContain('');
    expect(savedPasses).not.toContain(null);

    const user = await usersService.findOneByEmail('register-2@test.fr');
    expect(user?.pass).toBe('');
    expect(user?.pass2).toMatch(/^\$2[aby]\$/);
  });
});
