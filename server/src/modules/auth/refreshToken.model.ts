import { Schema, model, type InferSchemaType } from 'mongoose';

export const REVOKE_REASONS = ['rotated', 'logout', 'reuse', 'user_inactive'] as const;

/**
 * One row per issued refresh token. Only the SHA-256 hash is stored.
 * `family` groups a login session's rotation chain for reuse detection (ADR 0002).
 */
const refreshTokenSchema = new Schema(
  {
    tokenHash: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    family: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    /** `rotated` tokens get a short grace window for parallel refreshes; others never do. */
    revokedReason: { type: String, enum: REVOKE_REASONS, default: null },
  },
  { timestamps: true },
);

refreshTokenSchema.index({ tokenHash: 1 }, { unique: true });
refreshTokenSchema.index({ family: 1 });
// Mongo removes rows once expired; reuse detection only matters within the TTL anyway.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type RefreshToken = InferSchemaType<typeof refreshTokenSchema>;
export const RefreshTokenModel = model('RefreshToken', refreshTokenSchema);
