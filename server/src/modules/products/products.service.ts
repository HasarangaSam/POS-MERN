import { trusted, type QueryFilter } from 'mongoose';
import { AppError } from '../../lib/AppError';
import { duplicateKeyField, escapeRegex, isDuplicateKeyError } from '../../lib/schemas';
import type { Role } from '../users/users.model';
import { NAME_COLLATION } from '../categories/categories.model';
import * as categoryService from '../categories/categories.service';
import { ProductModel, toPublicProduct, type Product, type PublicProduct } from './products.model';
import type {
  CreateProductBody,
  ListQuery,
  SearchQuery,
  StockAdjustBody,
  UpdateProductBody,
} from './products.schema';

export const SEARCH_LIMIT = 10;

const notFound = () => AppError.notFound('Product not found');

/** Case-insensitive name contains, SKU prefix, or exact barcode. */
function textMatch(q: string): QueryFilter<Product> {
  const escaped = escapeRegex(q);
  return {
    $or: [
      { name: new RegExp(escaped, 'i') },
      { sku: new RegExp(`^${escapeRegex(q.toUpperCase())}`) },
      { barcode: q },
    ],
  };
}

function mapWriteError(err: unknown): never {
  if (isDuplicateKeyError(err)) {
    const field = duplicateKeyField(err) === 'barcode' ? 'barcode' : 'SKU';
    throw AppError.conflict(`Another product already uses this ${field}`);
  }
  throw err;
}

async function assertCategory(categoryId: string | null | undefined): Promise<void> {
  if (!categoryId) return;
  if (!(await categoryService.exists(categoryId))) {
    throw AppError.badRequest('Invalid request', [
      { path: 'body.categoryId', message: 'Category not found' },
    ]);
  }
}

export type ProductPage = { items: PublicProduct[]; page: number; limit: number; total: number };

export async function list(query: ListQuery, role: Role): Promise<ProductPage> {
  if (query.includeArchived && role !== 'admin') throw AppError.forbidden();

  const filter: QueryFilter<Product> = {};
  if (!query.includeArchived) filter.isActive = true;
  if (query.categoryId) filter.categoryId = query.categoryId;
  if (query.q) Object.assign(filter, textMatch(query.q));

  const { page, limit } = query;
  const [rows, total] = await Promise.all([
    ProductModel.find(filter)
      .collation(NAME_COLLATION)
      .sort({ name: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    ProductModel.countDocuments(filter),
  ]);
  return { items: rows.map(toPublicProduct), page, limit, total };
}

/**
 * Till lookup: active products only. An exact barcode or SKU hit (a scan) comes first,
 * then name/SKU matches alphabetically.
 */
export async function search({ q }: SearchQuery): Promise<PublicProduct[]> {
  const exact = await ProductModel.findOne({
    isActive: true,
    $or: [{ barcode: q }, { sku: q.toUpperCase() }],
  });
  const filter: QueryFilter<Product> = { isActive: true, ...textMatch(q) };
  if (exact) filter._id = trusted({ $ne: exact._id });

  const rest = await ProductModel.find(filter)
    .collation(NAME_COLLATION)
    .sort({ name: 1, _id: 1 })
    .limit(exact ? SEARCH_LIMIT - 1 : SEARCH_LIMIT);
  return [...(exact ? [exact] : []), ...rest].map(toPublicProduct);
}

export async function getById(id: string, role: Role): Promise<PublicProduct> {
  const row = await ProductModel.findById(id);
  if (!row || (!row.isActive && role !== 'admin')) throw notFound();
  return toPublicProduct(row);
}

export async function create(body: CreateProductBody): Promise<PublicProduct> {
  await assertCategory(body.categoryId);
  try {
    const row = await ProductModel.create({
      name: body.name,
      sku: body.sku,
      barcode: body.barcode ?? null,
      categoryId: body.categoryId ?? null,
      priceCents: body.priceCents,
      stockQty: body.stockQty ?? 0,
    });
    return toPublicProduct(row);
  } catch (err) {
    return mapWriteError(err);
  }
}

export async function update(id: string, body: UpdateProductBody): Promise<PublicProduct> {
  await assertCategory(body.categoryId);
  // Copy known keys only: the body is already strict, this keeps the update explicit.
  const set: Partial<Record<keyof UpdateProductBody, unknown>> = {};
  for (const key of ['name', 'sku', 'barcode', 'categoryId', 'priceCents', 'isActive'] as const) {
    if (body[key] !== undefined) set[key] = body[key];
  }
  try {
    const row = await ProductModel.findByIdAndUpdate(
      id,
      { $set: set },
      { returnDocument: 'after', runValidators: true },
    );
    if (!row) throw notFound();
    return toPublicProduct(row);
  } catch (err) {
    return mapWriteError(err);
  }
}

/** Soft delete: archived products stay referenced by past sales. Idempotent. */
export async function archive(id: string): Promise<void> {
  const { matchedCount } = await ProductModel.updateOne({ _id: id }, { isActive: false });
  if (matchedCount === 0) throw notFound();
}

/** Atomic `$inc` guarded so stock can never go below zero. */
export async function adjustStock(id: string, { delta }: StockAdjustBody): Promise<PublicProduct> {
  const row = await ProductModel.findOneAndUpdate(
    { _id: id, stockQty: trusted({ $gte: -delta }) },
    { $inc: { stockQty: delta } },
    { returnDocument: 'after' },
  );
  if (row) return toPublicProduct(row);
  if (!(await ProductModel.exists({ _id: id }))) throw notFound();
  throw new AppError(409, 'INSUFFICIENT_STOCK', 'Not enough stock to remove that many');
}
