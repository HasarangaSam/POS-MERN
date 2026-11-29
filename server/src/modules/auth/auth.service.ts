import { randomUUID } from 'node:crypto';
import { trusted, type Types } from 'mongoose';
import { env } from '../../config/env';
import { AppError } from '../../lib/AppError';
import { logger } from '../../lib/logger';
import { fakeVerify, verifyPassword } from '../../lib/password';
import { generateRefreshToken, hashToken, signAccessToken } from '../../lib/tokens';
import { UserModel, toPublicUser, type PublicUser, type UserDoc } from '../users/users.model';
import { RefreshTokenModel } from './refreshToken.model';
import { refreshCookieSchema, type LoginBody } from './auth.schema';

export type AuthResult = {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: PublicUser;
};

const INVALID_CREDENTIALS = 'Invalid email or password';
const INVALID_SESSION = 'Session expired, please sign in again';
const ROTATION_GRACE_MS = 10_000;

/** Lost a refresh race to a parallel request. The caller must NOT clear the (newer) cookie. */
export class RefreshRaceError extends AppError {
  constructor() {
    super(401, 'UNAUTHORIZED', 'Session was refreshed elsewhere, retry');
  }
}

async function issueTokens(user: UserDoc, family: string): Promise<AuthResult> {
  const refreshToken = generateRefreshToken();
  const refreshExpiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86_400_000);
  await RefreshTokenModel.create({
    tokenHash: hashToken(refreshToken),
    userId: user._id,
    family,
    expiresAt: refreshExpiresAt,
  });
  return {
    accessToken: signAccessToken({ sub: user._id.toString(), role: user.role }),
    refreshToken,
    refreshExpiresAt,
    user: toPublicUser(user),
  };
}

export async function login({ email, password }: LoginBody): Promise<AuthResult> {
  const user = await UserModel.findOne({ email }).select('+passwordHash');
  const ok = user ? await verifyPassword(user.passwordHash, password) : await fakeVerify(password);
  // Same message for unknown email, wrong password and disabled account.
  if (!user || !ok || !user.isActive) throw AppError.unauthorized(INVALID_CREDENTIALS);
  return issueTokens(user, randomUUID());
}

async function revokeFamily(family: string, userId: Types.ObjectId): Promise<void> {
  await RefreshTokenModel.updateMany(
    { family, revokedAt: null },
    { revokedAt: new Date(), revokedReason: 'reuse' },
  );
  logger.warn(
    { family, userId: userId.toString() },
    'Refresh token reuse detected; family revoked',
  );
}

/** Rotates the refresh token. A revoked token being replayed revokes its whole family. */
export async function refresh(rawToken: unknown): Promise<AuthResult> {
  const parsed = refreshCookieSchema.safeParse(rawToken);
  if (!parsed.success) throw AppError.unauthorized(INVALID_SESSION);
  const tokenHash = hashToken(parsed.data);

  // Atomically claim the token so two concurrent refreshes can't both succeed.
  const now = new Date();
  const claimed = await RefreshTokenModel.findOneAndUpdate(
    { tokenHash, revokedAt: null, expiresAt: trusted({ $gt: now }) }, // server-built operator; sanitizeFilter is on
    { revokedAt: now, revokedReason: 'rotated' },
  );

  if (!claimed) {
    const existing = await RefreshTokenModel.findOne({ tokenHash });
    if (existing?.revokedAt) {
      // Just rotated by a concurrent request (e.g. a second tab), whose replacement the browser
      // holds or is about to. Not theft, so don't burn the family. Only `rotated` qualifies:
      // a token revoked by logout, reuse or a disabled user never gets the grace window.
      const recentlyRotated =
        existing.revokedReason === 'rotated' &&
        now.getTime() - existing.revokedAt.getTime() < ROTATION_GRACE_MS;
      if (recentlyRotated) throw new RefreshRaceError();
      await revokeFamily(existing.family, existing.userId);
    }
    throw AppError.unauthorized(INVALID_SESSION);
  }

  const user = await UserModel.findById(claimed.userId);
  if (!user || !user.isActive) {
    await RefreshTokenModel.updateMany(
      { family: claimed.family },
      { revokedAt: now, revokedReason: 'user_inactive' },
    );
    throw AppError.unauthorized(INVALID_SESSION);
  }
  return issueTokens(user, claimed.family);
}

/** Revokes the presented token. Idempotent: unknown/garbage tokens are ignored. */
export async function logout(rawToken: unknown): Promise<void> {
  const parsed = refreshCookieSchema.safeParse(rawToken);
  if (!parsed.success) return;
  await RefreshTokenModel.updateOne(
    { tokenHash: hashToken(parsed.data), revokedAt: null },
    { revokedAt: new Date(), revokedReason: 'logout' },
  );
}

export async function me(userId: string): Promise<PublicUser> {
  const user = await UserModel.findById(userId);
  if (!user || !user.isActive) throw AppError.unauthorized();
  return toPublicUser(user);
}
