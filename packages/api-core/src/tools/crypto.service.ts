import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import * as md5 from 'md5';

const PASSWORD_BCRYPT_COST = 12;

@Injectable()
export class CryptoService {
  key: string;

  constructor(private readonly configService: ConfigService) {
    this.key = this.configService.get<string>('CAMAP_KEY');
  }

  sha1(stringToHash: string) {
    return crypto
      .createHash('sha1')
      .update(`${this.key}${stringToHash}`)
      .digest('hex');
  }

  md5(stringToHash: string) {
    return md5(`${this.key}${stringToHash}`);
  }

  /**
   * Hash a password. Bcrypt only reads the first 72 bytes of its input:
   * use it for passwords only, never for long tokens (see hashToken).
   */
  async bcrypt(stringToHash: string): Promise<string> {
    return bcrypt.hash(stringToHash, PASSWORD_BCRYPT_COST);
  }

  async bcryptCompare(
    stringToCompare: string,
    hashedString: string,
  ): Promise<boolean> {
    return bcrypt.compare(stringToCompare, hashedString);
  }

  /** True if the bcrypt hash was computed with a lower cost than the current one */
  bcryptNeedsRehash(hashedString: string): boolean {
    return bcrypt.getRounds(hashedString) < PASSWORD_BCRYPT_COST;
  }

  /**
   * Hash a long random token (e.g. a JWT refresh token) with SHA-256.
   * A slow hash is useless for high-entropy tokens, and bcrypt would truncate them.
   */
  hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  isTokenMatching(token: string, hashedToken: string | null): boolean {
    if (!hashedToken) return false;

    const expected = Buffer.from(hashedToken, 'utf8');
    const actual = Buffer.from(this.hashToken(token), 'utf8');
    if (expected.length !== actual.length) return false;

    return crypto.timingSafeEqual(expected, actual);
  }
}
