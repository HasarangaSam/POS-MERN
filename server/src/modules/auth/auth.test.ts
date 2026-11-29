import { describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import express from 'express';
import { trusted } from 'mongoose';
import { createApp } from '../../app';
import { useTestDb } from '../../test/db';
import { hashPassword } from '../../lib/password';
import { signAccessToken } from '../../lib/tokens';
import { authenticate, requireRole } from '../../middleware/auth';
import { errorHandler } from '../../middleware/errorHandler';
import { UserModel, type Role } from '../users/users.model';
import { RefreshTokenModel } from './refreshToken.model';

useTestDb();
const app = createApp();

const PASSWORD = 'correct horse battery staple';

async function createUser(overrides: { email?: string; role?: Role; isActive?: boolean } = {}) {
  return UserModel.create({
    email: overrides.email ?? 'cashier@example.com',
    name: 'Test User',
    passwordHash: await hashPassword(PASSWORD),
    role: overrides.role ?? 'cashier',
    isActive: overrides.isActive ?? true,
  });
}

/** Extracts the raw `rt` cookie value from a Set-Cookie header. */
function getRefreshCookie(res: request.Response): string | undefined {
  const raw = res.headers['set-cookie'] as unknown;
  const cookies = Array.isArray(raw) ? (raw as string[]) : [];
  const rt = cookies.find((c) => c.startsWith('rt='));
  return rt?.split(';')[0]?.slice(3) || undefined;
}

/** Moves past the rotation grace window so a replay counts as reuse, not a race. */
async function ageRevocations() {
  await RefreshTokenModel.updateMany(
    { revokedAt: trusted({ $ne: null }) },
    { revokedAt: new Date(Date.now() - 60_000) },
  );
}

async function login(email = 'cashier@example.com', password = PASSWORD) {
  return request(app).post('/api/v1/auth/login').send({ email, password });
}

describe('POST /auth/login', () => {
  it('returns access token + user and sets a hardened refresh cookie', async () => {
    await createUser();
    const res = await login('  Cashier@Example.com ');

    expect(res.status).toBe(200);
    expect(res.body.data.user).toEqual({
      id: expect.any(String),
      email: 'cashier@example.com',
      name: 'Test User',
      role: 'cashier',
    });
    expect(res.body.data.user.passwordHash).toBeUndefined();
    const decoded = jwt.decode(res.body.data.accessToken) as jwt.JwtPayload;
    expect(decoded).toMatchObject({ sub: res.body.data.user.id, role: 'cashier' });
    expect((decoded.exp ?? 0) - (decoded.iat ?? 0)).toBe(15 * 60);

    const setCookie = (res.headers['set-cookie'] as unknown as string[]).join(';');
    expect(setCookie).toMatch(/rt=[A-Za-z0-9_-]{43}/);
    expect(setCookie).toMatch(/HttpOnly/);
    expect(setCookie).toMatch(/Secure/);
    expect(setCookie).toMatch(/SameSite=Strict/);
    expect(setCookie).toMatch(/Path=\/api\/v1\/auth/);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('stores only the hash of the refresh token', async () => {
    await createUser();
    const rt = getRefreshCookie(await login());
    const rows = await RefreshTokenModel.find().lean();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.tokenHash).not.toBe(rt);
    expect(rows[0]?.tokenHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('rejects a wrong password, unknown email and disabled user with the same 401', async () => {
    await createUser();
    await createUser({ email: 'gone@example.com', isActive: false });

    for (const [email, pw] of [
      ['cashier@example.com', 'wrong'],
      ['nobody@example.com', PASSWORD],
      ['gone@example.com', PASSWORD],
    ] as const) {
      const res = await login(email, pw);
      expect(res.status).toBe(401);
      expect(res.body.error).toEqual({
        code: 'UNAUTHORIZED',
        message: 'Invalid email or password',
      });
      expect(getRefreshCookie(res)).toBeUndefined();
    }
  });

  it('400s on invalid body, unknown keys and operator injection', async () => {
    const bad = [
      {},
      { email: 'not-an-email', password: 'x' },
      { email: 'a@b.co', password: '' },
      { email: 'a@b.co', password: 'x', role: 'admin' },
      { email: { $gt: '' }, password: 'x' },
    ];
    for (const body of bad) {
      const res = await request(app).post('/api/v1/auth/login').send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });
});

describe('POST /auth/refresh', () => {
  it('rotates the token and returns a new access token', async () => {
    await createUser();
    const rt1 = getRefreshCookie(await login());

    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${rt1}`);
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.body.data.user.email).toBe('cashier@example.com');
    const rt2 = getRefreshCookie(res);
    expect(rt2).toBeDefined();
    expect(rt2).not.toBe(rt1);

    // The new token works.
    const again = await request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${rt2}`);
    expect(again.status).toBe(200);
  });

  it('detects reuse of a rotated token and revokes the whole family', async () => {
    await createUser();
    const rt1 = getRefreshCookie(await login());
    const rt2 = getRefreshCookie(
      await request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${rt1}`),
    );

    await ageRevocations();

    const replay = await request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${rt1}`);
    expect(replay.status).toBe(401);

    // The legitimate latest token is now dead too.
    const victim = await request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${rt2}`);
    expect(victim.status).toBe(401);
    expect(await RefreshTokenModel.countDocuments({ revokedAt: null })).toBe(0);
  });

  it('treats a parallel refresh (two tabs) as a race, not theft, and keeps the cookie', async () => {
    await createUser();
    const rt1 = getRefreshCookie(await login());

    const [a, b] = await Promise.all([
      request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${rt1}`),
      request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${rt1}`),
    ]);
    const winner = a.status === 200 ? a : b;
    const loser = a.status === 200 ? b : a;
    expect(winner.status).toBe(200);
    expect(loser.status).toBe(401);
    // Must not clear the browser's (now newer) cookie.
    expect(loser.headers['set-cookie']).toBeUndefined();

    // The winner's token still works: the family was not revoked.
    const rt2 = getRefreshCookie(winner);
    const next = await request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${rt2}`);
    expect(next.status).toBe(200);
  });

  it('grants the race grace even before the winner has stored its replacement', async () => {
    await createUser();
    const rt1 = getRefreshCookie(await login());
    // Winner has claimed (rotated) the token but not yet inserted the new one.
    await RefreshTokenModel.updateMany({}, { revokedAt: new Date(), revokedReason: 'rotated' });

    const loser = await request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${rt1}`);
    expect(loser.status).toBe(401);
    expect(loser.headers['set-cookie']).toBeUndefined();
    expect(await RefreshTokenModel.countDocuments({ revokedReason: 'reuse' })).toBe(0);
  });

  it('gives no grace to a token revoked by logout', async () => {
    await createUser();
    const rt = getRefreshCookie(await login());
    await request(app).post('/api/v1/auth/logout').set('Cookie', `rt=${rt}`);

    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${rt}`);
    expect(res.status).toBe(401);
    expect((res.headers['set-cookie'] as unknown as string[]).join(';')).toMatch(/rt=;/);
  });

  it('does not touch other sessions of the same user on reuse', async () => {
    await createUser();
    const tillA = getRefreshCookie(await login());
    const tillB = getRefreshCookie(await login());
    await request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${tillA}`);
    await ageRevocations();
    await request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${tillA}`); // reuse

    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${tillB}`);
    expect(res.status).toBe(200);
  });

  it('401s and clears the cookie when missing, malformed, unknown or expired', async () => {
    const user = await createUser();
    await RefreshTokenModel.create({
      tokenHash: 'x'.repeat(64),
      userId: user._id,
      family: 'f',
      expiresAt: new Date(Date.now() - 1000),
    });

    const cases = [undefined, 'rt=short', `rt=${'A'.repeat(43)}`];
    for (const cookie of cases) {
      const req = request(app).post('/api/v1/auth/refresh');
      const res = await (cookie ? req.set('Cookie', cookie) : req);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect((res.headers['set-cookie'] as unknown as string[]).join(';')).toMatch(
        /rt=;.*Expires=Thu, 01 Jan 1970/,
      );
    }
  });

  it('401s when the token is expired', async () => {
    await createUser();
    const rt = getRefreshCookie(await login());
    await RefreshTokenModel.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${rt}`);
    expect(res.status).toBe(401);
  });

  it('401s when the user has been disabled since login', async () => {
    const user = await createUser();
    const rt = getRefreshCookie(await login());
    await UserModel.updateOne({ _id: user._id }, { isActive: false });
    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${rt}`);
    expect(res.status).toBe(401);
  });
});

describe('POST /auth/logout', () => {
  it('revokes the token, clears the cookie and returns 204', async () => {
    await createUser();
    const rt = getRefreshCookie(await login());

    const res = await request(app).post('/api/v1/auth/logout').set('Cookie', `rt=${rt}`);
    expect(res.status).toBe(204);
    expect((res.headers['set-cookie'] as unknown as string[]).join(';')).toMatch(/rt=;/);

    const after = await request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${rt}`);
    expect(after.status).toBe(401);
  });

  it('is idempotent without a cookie', async () => {
    const res = await request(app).post('/api/v1/auth/logout');
    expect(res.status).toBe(204);
  });
});

describe('GET /auth/me', () => {
  it('returns the current user', async () => {
    await createUser({ role: 'admin', email: 'admin@example.com' });
    const { accessToken } = (await login('admin@example.com')).body.data;
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ email: 'admin@example.com', role: 'admin' });
  });

  it('401s without a token, with a bad/expired token, or a deleted user', async () => {
    const user = await createUser();
    const expired = jwt.sign(
      { sub: user._id.toString(), role: 'cashier' },
      'test-access-secret-that-is-at-least-32-chars',
      { expiresIn: -10 },
    );
    const wrongSecret = jwt.sign({ sub: user._id.toString(), role: 'cashier' }, 'x'.repeat(40));
    const noneAlg = jwt.sign({ sub: user._id.toString(), role: 'admin' }, '', {
      algorithm: 'none',
    });
    const ghost = signAccessToken({ sub: '64b000000000000000000000', role: 'admin' });

    for (const header of [
      undefined,
      'Bearer',
      'Basic abc',
      `Bearer ${expired}`,
      `Bearer ${wrongSecret}`,
      `Bearer ${noneAlg}`,
      `Bearer ${ghost}`,
    ]) {
      const req = request(app).get('/api/v1/auth/me');
      const res = await (header ? req.set('Authorization', header) : req);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    }
  });
});

describe('requireRole', () => {
  const rbacApp = express();
  rbacApp.get('/admin-only', authenticate, requireRole('admin'), (_req, res) => {
    res.json({ data: 'ok' });
  });
  rbacApp.use(errorHandler);

  it('403s for the wrong role and passes for the right one', async () => {
    const cashier = signAccessToken({ sub: '64b000000000000000000001', role: 'cashier' });
    const admin = signAccessToken({ sub: '64b000000000000000000002', role: 'admin' });

    const denied = await request(rbacApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${cashier}`);
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('FORBIDDEN');

    const allowed = await request(rbacApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${admin}`);
    expect(allowed.status).toBe(200);
  });

  it('401s without a token', async () => {
    const res = await request(rbacApp).get('/admin-only');
    expect(res.status).toBe(401);
  });
});
