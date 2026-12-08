import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { addSeconds } from 'date-fns';
import { Repository } from 'typeorm';
import { CacheService } from '../tools/cache.service';
import { CryptoService } from '../tools/crypto.service';
import { CacheEntity } from '../tools/models/cache.entity';

/** Without any new failure, the counter of an account is reset after this delay */
const LOGIN_ATTEMPTS_TTL_SECONDS = 24 * 60 * 60;

/**
 * Minimum delay (in seconds) between two login attempts on the same account,
 * according to the number of attempts already made without success:
 * 1-4 → none, 5-9 → 5 min, 10-14 → 15 min, 15+ → 1 h.
 */
export const LOGIN_BLOCKING_THRESHOLDS: ReadonlyArray<{
  attempts: number;
  delayInSeconds: number;
}> = [
  { attempts: 15, delayInSeconds: 3600 },
  { attempts: 10, delayInSeconds: 900 },
  { attempts: 5, delayInSeconds: 300 },
];

const MIN_DELAY_SQL = `CASE
  ${LOGIN_BLOCKING_THRESHOLDS.map(
    ({ attempts, delayInSeconds }) =>
      `WHEN CAST(value AS UNSIGNED) >= ${attempts} THEN ${delayInSeconds}`,
  ).join(' ')}
  ELSE 0
END`;

/** Delay imposed after a failed attempt, if this attempt reaches a threshold */
export const getBlockingDelayReachedAt = (attempts: number): number | undefined =>
  LOGIN_BLOCKING_THRESHOLDS.find((threshold) => threshold.attempts === attempts)
    ?.delayInSeconds;

interface MysqlOkPacket {
  affectedRows: number;
  insertId: number;
}

export interface LoginAttemptReservation {
  /** false if the account is temporarily blocked */
  allowed: boolean;
  /** attempts without success, including this one if it is allowed */
  attempts: number;
}

/**
 * Limits login attempts per account (the client IP is not available behind the load balancer).
 *
 * The counter is stored in the Cache table, keyed by a hash of the email:
 * `value` = number of attempts without success, `cdate` = date of the last attempt.
 * Each attempt is reserved by a single atomic statement, so that parallel requests
 * cannot exceed the limit. Unknown emails are counted too, so that a blocked login
 * does not reveal whether an account exists.
 */
@Injectable()
export class LoginAttemptService {
  constructor(
    @InjectRepository(CacheEntity)
    private readonly cacheRepo: Repository<CacheEntity>,
    private readonly cryptoService: CryptoService,
  ) {}

  /** Reserve a login attempt for this email */
  async reserveAttempt(
    email: string,
    now = new Date(),
  ): Promise<LoginAttemptReservation> {
    const name = this.getCacheName(email);
    const expire = addSeconds(now, LOGIN_ATTEMPTS_TTL_SECONDS);

    const incremented = await this.incrementIfAllowed(name, now, expire);
    if (incremented) return incremented;

    const inserted: MysqlOkPacket = await this.cacheRepo.query(
      `INSERT IGNORE INTO Cache (name, value, expire, cdate) VALUES (?, '1', ?, ?)`,
      [name, expire, now],
    );
    if (inserted.affectedRows === 1) return { allowed: true, attempts: 1 };

    // the row was created by a parallel attempt in the meantime
    return (
      (await this.incrementIfAllowed(name, now, expire)) ?? {
        allowed: false,
        attempts: await this.getAttempts(name),
      }
    );
  }

  /** Reset the counter after a successful login */
  async clearAttempts(email: string): Promise<void> {
    await this.cacheRepo.delete({ name: this.getCacheName(email) });
  }

  /**
   * @returns undefined if there is no counter yet for this email,
   * a reservation with allowed = false if the account is blocked
   */
  private async incrementIfAllowed(
    name: string,
    now: Date,
    expire: Date,
  ): Promise<LoginAttemptReservation | undefined> {
    // - assignments are evaluated from left to right: `value` reads the previous `expire`
    // - LAST_INSERT_ID(x) returns x in `insertId`: the new counter is read atomically
    const updated: MysqlOkPacket = await this.cacheRepo.query(
      `UPDATE Cache
        SET value = LAST_INSERT_ID(IF(expire < ?, 1, CAST(value AS UNSIGNED) + 1)),
            cdate = ?,
            expire = ?
        WHERE name = ?
          AND (expire < ? OR cdate <= DATE_SUB(?, INTERVAL ${MIN_DELAY_SQL} SECOND))`,
      [now, now, expire, name, now, now],
    );
    if (updated.affectedRows === 1) {
      return { allowed: true, attempts: updated.insertId };
    }

    const attempts = await this.getAttempts(name);
    if (attempts === 0) return undefined;
    return { allowed: false, attempts };
  }

  private async getAttempts(name: string): Promise<number> {
    const rows: Array<{ attempts: string | number }> = await this.cacheRepo.query(
      `SELECT CAST(value AS UNSIGNED) AS attempts FROM Cache WHERE name = ?`,
      [name],
    );
    return rows.length ? Number(rows[0].attempts) : 0;
  }

  private getCacheName(email: string): string {
    const normalizedEmail = email.trim().toLowerCase();
    return `${CacheService.PREFIXES.loginAttempts}-${this.cryptoService.hashToken(
      normalizedEmail,
    )}`;
  }
}
