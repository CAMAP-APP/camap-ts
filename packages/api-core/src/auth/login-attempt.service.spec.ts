import { Repository } from 'typeorm';
import { CryptoService } from '../tools/crypto.service';
import { CacheEntity } from '../tools/models/cache.entity';
import { LoginAttemptService } from './login-attempt.service';

/**
 * Fake Cache table holding the counter of a single account, below the blocking threshold.
 * With `withParallelAttempt`, another login attempt on the same account is counted
 * right after the first query of the tested attempt.
 */
const createFakeCacheRepo = ({ withParallelAttempt = false } = {}) => {
  let attempts: number | undefined;
  let parallelAttemptDone = !withParallelAttempt;

  const execute = (sql: string) => {
    if (sql.startsWith('INSERT IGNORE')) {
      if (attempts !== undefined) return { affectedRows: 0, insertId: 0 };
      attempts = 1;
      return { affectedRows: 1, insertId: 0 };
    }
    if (sql.startsWith('UPDATE')) {
      if (attempts === undefined) return { affectedRows: 0, insertId: 0 };
      attempts += 1;
      return { affectedRows: 1, insertId: attempts };
    }
    if (sql.startsWith('SELECT')) {
      return attempts === undefined ? [] : [{ attempts }];
    }
    throw new Error(`Unexpected query: ${sql}`);
  };

  const query = jest.fn(async (sql: string) => {
    const result = execute(sql.trim());
    if (!parallelAttemptDone) {
      parallelAttemptDone = true;
      attempts = (attempts ?? 0) + 1;
    }
    return result;
  });

  return {
    repo: { query } as unknown as Repository<CacheEntity>,
    getAttempts: () => attempts,
  };
};

const cryptoService = { hashToken: (token: string) => token } as CryptoService;

describe('LoginAttemptService', () => {
  it('Should count the attempts of an account', async () => {
    const { repo, getAttempts } = createFakeCacheRepo();
    const service = new LoginAttemptService(repo, cryptoService);

    expect(await service.reserveAttempt('user@test.fr')).toEqual({
      allowed: true,
      attempts: 1,
    });
    expect(await service.reserveAttempt('user@test.fr')).toEqual({
      allowed: true,
      attempts: 2,
    });
    expect(getAttempts()).toBe(2);
  });

  it('Should count the first attempt of an account despite a parallel attempt', async () => {
    const { repo, getAttempts } = createFakeCacheRepo({ withParallelAttempt: true });
    const service = new LoginAttemptService(repo, cryptoService);

    expect((await service.reserveAttempt('user@test.fr')).allowed).toBe(true);
    expect(getAttempts()).toBe(2);
  });
});
