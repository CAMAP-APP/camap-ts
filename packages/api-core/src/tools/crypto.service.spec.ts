import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { CryptoService } from './crypto.service';

describe('CryptoService', () => {
  const service = new CryptoService({
    get: () => 'key',
  } as unknown as ConfigService);

  describe('bcrypt', () => {
    it('Should hash passwords with cost 12', async () => {
      const hash = await service.bcrypt('password');

      expect(bcrypt.getRounds(hash)).toBe(12);
      expect(await service.bcryptCompare('password', hash)).toBe(true);
    });

    it('Should ask for a rehash only if the cost is lower than the current one', async () => {
      const oldHash = await bcrypt.hash('password', 10);
      const currentHash = await service.bcrypt('password');

      expect(service.bcryptNeedsRehash(oldHash)).toBe(true);
      expect(service.bcryptNeedsRehash(currentHash)).toBe(false);
    });
  });

  describe('tokens', () => {
    // two tokens sharing their first 72 bytes, like two JWTs of the same user
    const commonPrefix = 'x'.repeat(80);
    const token = `${commonPrefix}.signature-1`;
    const otherToken = `${commonPrefix}.signature-2`;

    it('Should match the hashed token', () => {
      expect(service.isTokenMatching(token, service.hashToken(token))).toBe(
        true,
      );
    });

    it('Should not match another token, even with the same first 72 bytes', () => {
      expect(
        service.isTokenMatching(otherToken, service.hashToken(token)),
      ).toBe(false);
    });

    it('Should not match a missing or legacy bcrypt hash', async () => {
      const legacyBcryptHash = await bcrypt.hash(token, 10);

      expect(service.isTokenMatching(token, null)).toBe(false);
      expect(service.isTokenMatching(token, legacyBcryptHash)).toBe(false);
    });
  });
});
