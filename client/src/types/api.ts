/** Mirrors docs/api.md. Keep both in sync in the same change. */

export type ApiSuccess<T, M = undefined> = M extends undefined ? { data: T } : { data: T; meta: M };

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INSUFFICIENT_STOCK'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export type ApiErrorBody = {
  error: {
    code: ErrorCode;
    message: string;
    details?: { path: string; message: string }[];
  };
};

// ── Auth ────────────────────────────────────────────────
export type Role = 'admin' | 'cashier';

export type User = {
  id: string;
  email: string;
  name: string;
  role: Role;
};

/** POST /auth/login body */
export type LoginRequest = { email: string; password: string };

/** POST /auth/login and POST /auth/refresh → data */
export type AuthSession = { accessToken: string; user: User };

// ── Catalog ─────────────────────────────────────────────
export type PageMeta = { page: number; limit: number; total: number };

export type Category = { id: string; name: string };

/** POST /categories and PATCH /categories/:id body */
export type CategoryRequest = { name: string };

export type Product = {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  categoryId: string | null;
  /** Integer cents. */
  priceCents: number;
  stockQty: number;
  /** false = archived (soft-deleted). */
  isActive: boolean;
};

/** GET /products query */
export type ProductListQuery = {
  q?: string;
  categoryId?: string;
  page?: number;
  limit?: number;
  /** Admin only. */
  includeArchived?: boolean;
};

/** POST /products body */
export type CreateProductRequest = {
  name: string;
  sku: string;
  barcode?: string | null;
  categoryId?: string | null;
  priceCents: number;
  stockQty?: number;
};

/** PATCH /products/:id body (non-empty). Stock goes through /stock. */
export type UpdateProductRequest = Partial<Omit<CreateProductRequest, 'stockQty'>> & {
  isActive?: boolean;
};

/** PATCH /products/:id/stock body */
export type StockAdjustRequest = { delta: number };
