import { AppError } from '../../lib/AppError';
import { isDuplicateKeyError } from '../../lib/schemas';
import { ProductModel } from '../products/products.model';
import {
  CategoryModel,
  NAME_COLLATION,
  toPublicCategory,
  type PublicCategory,
} from './categories.model';
import type { CategoryBody } from './categories.schema';

const duplicate = () => AppError.conflict('A category with this name already exists');

export async function list(): Promise<PublicCategory[]> {
  const rows = await CategoryModel.find().collation(NAME_COLLATION).sort({ name: 1 });
  return rows.map(toPublicCategory);
}

export async function create(body: CategoryBody): Promise<PublicCategory> {
  try {
    return toPublicCategory(await CategoryModel.create({ name: body.name }));
  } catch (err) {
    if (isDuplicateKeyError(err)) throw duplicate();
    throw err;
  }
}

export async function update(id: string, body: CategoryBody): Promise<PublicCategory> {
  try {
    const row = await CategoryModel.findByIdAndUpdate(
      id,
      { name: body.name },
      { returnDocument: 'after', runValidators: true },
    );
    if (!row) throw AppError.notFound('Category not found');
    return toPublicCategory(row);
  } catch (err) {
    if (isDuplicateKeyError(err)) throw duplicate();
    throw err;
  }
}

/** Refuses while any product (active or archived) still points at the category. */
export async function remove(id: string): Promise<void> {
  if (await ProductModel.exists({ categoryId: id })) {
    throw AppError.conflict(
      'Move the products in this category (including archived ones) to another category first',
    );
  }
  const { deletedCount } = await CategoryModel.deleteOne({ _id: id });
  if (deletedCount === 0) throw AppError.notFound('Category not found');
}

export async function exists(id: string): Promise<boolean> {
  return (await CategoryModel.exists({ _id: id })) !== null;
}
