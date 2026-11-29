/**
 * Creates the first admin from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD.
 * Idempotent: an existing user with that email is left untouched, and sample categories and
 * products are only added while the catalog is empty.
 */
import { z } from 'zod';
import { connectDb, disconnectDb } from '../src/config/db';
import { logger } from '../src/lib/logger';
import { hashPassword } from '../src/lib/password';
import { UserModel } from '../src/modules/users/users.model';
import { CategoryModel, NAME_COLLATION } from '../src/modules/categories/categories.model';
import { ProductModel } from '../src/modules/products/products.model';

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
  await seedCatalog();
  await disconnectDb();
}

/** Sample stationery catalog, added only to an empty catalog. Prices in LKR cents. */
const SAMPLE_CATALOG: Record<
  string,
  { name: string; sku: string; priceCents: number; stockQty: number }[]
> = {
  Pens: [
    { name: 'Blue ballpoint pen', sku: 'PEN-BP-BLU', priceCents: 4000, stockQty: 200 },
    { name: 'Black gel pen 0.5mm', sku: 'PEN-GEL-BLK', priceCents: 12000, stockQty: 80 },
    { name: 'Yellow highlighter', sku: 'PEN-HL-YEL', priceCents: 15000, stockQty: 60 },
  ],
  Paper: [
    { name: 'A4 copy paper (500 sheets)', sku: 'PAP-A4-500', priceCents: 185000, stockQty: 25 },
    { name: 'CR exercise book 120 pages', sku: 'PAP-CR-120', priceCents: 22000, stockQty: 120 },
  ],
  'Office supplies': [
    { name: 'Stapler (24/6)', sku: 'OFF-STP-246', priceCents: 65000, stockQty: 15 },
    { name: '30cm plastic ruler', sku: 'OFF-RUL-30', priceCents: 6000, stockQty: 90 },
    { name: 'Glue stick 21g', sku: 'OFF-GLU-21', priceCents: 18000, stockQty: 4 },
  ],
};

async function seedCatalog() {
  if ((await ProductModel.estimatedDocumentCount()) > 0) {
    logger.info('Catalog already has products, skipping sample data');
    return;
  }
  let count = 0;
  for (const [categoryName, products] of Object.entries(SAMPLE_CATALOG)) {
    const category =
      (await CategoryModel.findOne({ name: categoryName }).collation(NAME_COLLATION)) ??
      (await CategoryModel.create({ name: categoryName }));
    await ProductModel.insertMany(products.map((p) => ({ ...p, categoryId: category._id })));
    count += products.length;
  }
  logger.info({ count }, 'Sample products created');
}

main().catch(async (err: unknown) => {
  logger.fatal({ err }, 'Seed failed');
  await disconnectDb();
  process.exit(1);
});
