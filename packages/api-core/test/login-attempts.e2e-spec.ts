import { addHours, addMinutes, addSeconds } from 'date-fns';
import { LoginAttemptService } from '../src/auth/login-attempt.service';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

describe('Login attempts limit (e2e)', () => {
  let helper: TestContextHelper;
  let service: LoginAttemptService;
  let emailIndex = 0;
  let email: string;

  beforeAll(async () => {
    helper = await initTestApp();
    service = helper.app.get(LoginAttemptService);
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  beforeEach(() => {
    emailIndex += 1;
    email = `login-attempts-${emailIndex}@test.fr`;
  });

  const reserve = (count: number, now: Date) =>
    Promise.all(
      Array.from({ length: count }, () => service.reserveAttempt(email, now)),
    ).then((reservations) => reservations.map(({ allowed }) => allowed));

  it('Should allow 5 attempts, then wait 5 minutes', async () => {
    const start = new Date('2026-01-01T10:00:00Z');

    for (let i = 0; i < 5; i += 1) {
      expect((await service.reserveAttempt(email, start)).allowed).toBe(true);
    }
    expect((await service.reserveAttempt(email, addMinutes(start, 4))).allowed).toBe(false);
    expect((await service.reserveAttempt(email, addMinutes(start, 5))).allowed).toBe(true);
  });

  it('Should wait 15 minutes from the 10th attempt and 1 hour from the 15th', async () => {
    let now = new Date('2026-01-01T10:00:00Z');
    for (let i = 0; i < 10; i += 1) {
      now = addMinutes(now, 5);
      expect((await service.reserveAttempt(email, now)).allowed).toBe(true);
    }

    expect((await service.reserveAttempt(email, addMinutes(now, 14))).allowed).toBe(false);
    for (let i = 0; i < 5; i += 1) {
      now = addMinutes(now, 15);
      expect((await service.reserveAttempt(email, now)).allowed).toBe(true);
    }

    expect((await service.reserveAttempt(email, addMinutes(now, 59))).allowed).toBe(false);
    expect((await service.reserveAttempt(email, addHours(now, 1))).allowed).toBe(true);
  });

  it('Should allow a second attempt within the same second', async () => {
    // cdate (DATETIME) has no fractional seconds: 10:00:00.700 must not be stored
    // as 10:00:01, which would be after the second attempt and block it
    expect(
      (await service.reserveAttempt(email, new Date('2026-01-01T10:00:00.700Z'))).allowed,
    ).toBe(true);
    expect(
      await service.reserveAttempt(email, new Date('2026-01-01T10:00:00.900Z')),
    ).toEqual({ allowed: true, attempts: 2 });
  });

  it('Should return the number of attempts', async () => {
    const now = new Date('2026-01-01T10:00:00Z');
    await reserve(4, now);

    expect(await service.reserveAttempt(email, now)).toEqual({
      allowed: true,
      attempts: 5,
    });
    expect(await service.reserveAttempt(email, now)).toEqual({
      allowed: false,
      attempts: 5,
    });
  });

  it('Should not allow more than 5 parallel attempts', async () => {
    const results = await reserve(20, new Date('2026-01-01T10:00:00Z'));

    expect(results.filter((allowed) => allowed)).toHaveLength(5);
  });

  it('Should reset the counter after a successful login', async () => {
    const now = new Date('2026-01-01T10:00:00Z');
    await reserve(5, now);
    expect((await service.reserveAttempt(email, now)).allowed).toBe(false);

    await service.clearAttempts(email);

    expect((await service.reserveAttempt(email, now)).allowed).toBe(true);
  });

  it('Should reset the counter 24 hours after the last attempt', async () => {
    const now = new Date('2026-01-01T10:00:00Z');
    await reserve(5, now);

    const nextDay = addSeconds(addHours(now, 24), 1);
    for (let i = 0; i < 5; i += 1) {
      expect((await service.reserveAttempt(email, nextDay)).allowed).toBe(true);
    }
    expect((await service.reserveAttempt(email, nextDay)).allowed).toBe(false);
  });

  it('Should share the counter regardless of the email case', async () => {
    const now = new Date('2026-01-01T10:00:00Z');
    await reserve(5, now);

    expect((await service.reserveAttempt(` ${email.toUpperCase()} `, now)).allowed).toBe(
      false,
    );
  });
});
