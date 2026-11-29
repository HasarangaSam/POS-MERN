import { api, unwrap } from '@/lib/api';
import type {
  Category,
  CategoryRequest,
  CreateProductRequest,
  PageMeta,
  Product,
  ProductListQuery,
  StockAdjustRequest,
  UpdateProductRequest,
} from '@/types/api';

// ── Categories ──────────────────────────────────────────
export async function listCategories(): Promise<Category[]> {
  return unwrap(await api.get<{ data: Category[] }>('/categories'));
}

export async function createCategory(body: CategoryRequest): Promise<Category> {
  return unwrap(await api.post<{ data: Category }>('/categories', body));
}

export async function renameCategory({ id, name }: Category): Promise<Category> {
  return unwrap(await api.patch<{ data: Category }>(`/categories/${id}`, { name }));
}

export async function deleteCategory(id: string): Promise<void> {
  await api.delete(`/categories/${id}`);
}

// ── Products ────────────────────────────────────────────
export type ProductPage = { items: Product[]; meta: PageMeta };

export async function listProducts(query: ProductListQuery): Promise<ProductPage> {
  const res = await api.get<{ data: Product[]; meta: PageMeta }>('/products', { params: query });
  return { items: res.data.data, meta: res.data.meta };
}

export async function getProduct(id: string): Promise<Product> {
  return unwrap(await api.get<{ data: Product }>(`/products/${id}`));
}

export async function createProduct(body: CreateProductRequest): Promise<Product> {
  return unwrap(await api.post<{ data: Product }>('/products', body));
}

export async function updateProduct({
  id,
  ...body
}: UpdateProductRequest & { id: string }): Promise<Product> {
  return unwrap(await api.patch<{ data: Product }>(`/products/${id}`, body));
}

export async function archiveProduct(id: string): Promise<void> {
  await api.delete(`/products/${id}`);
}

export async function adjustStock({
  id,
  delta,
}: StockAdjustRequest & { id: string }): Promise<Product> {
  return unwrap(await api.patch<{ data: Product }>(`/products/${id}/stock`, { delta }));
}
