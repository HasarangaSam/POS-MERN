/**
 * Creates the first admin from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD.
 * Idempotent: an existing user with that email is left untouched.
 * Sample products are added once the catalog module exists.
 */
import { z } from 'zod';
import { connectDb, disconnectDb } from '../src/config/db';
import { logger } from '../src/lib/logger';
import { hashPassword } from '../src/lib/password';
import { UserModel } from '../src/modules/users/users.model';

const seedEnv = z
  .object({
    SEED_ADMIN_EMAIL: z.string().trim().toLowerCase().pipe(z.email()),
    SEED_ADMIN_PASSWORD: z.string().min(12, 'SEED_ADMIN_PASSWORD must be at least 12 characters'),
  })
  .parse(process.env);

async function main() {
  await connectDb();
  const existing = await UserModel.findOne({ email: seedEnv.SEED_ADMIN_EMAIL });
  if (existing) {
    logger.info({ email: existing.email }, 'Admin already exists, skipping');
  } else {
    await UserModel.create({
      email: seedEnv.SEED_ADMIN_EMAIL,
      name: 'Administrator',
      passwordHash: await hashPassword(seedEnv.SEED_ADMIN_PASSWORD),
      role: 'admin',
    });
    logger.info({ email: seedEnv.SEED_ADMIN_EMAIL }, 'Admin created');
  }
  await disconnectDb();
}

main().catch(async (err: unknown) => {
  logger.fatal({ err }, 'Seed failed');
  await disconnectDb();
  process.exit(1);
});
