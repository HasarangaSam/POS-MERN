import { z } from 'zod';
import { objectIdSchema } from '../../lib/schemas';

/** 1,000,000.00 in cents: a sanity cap, not a business rule. */
const MAX_PRICE_CENTS = 100_000_000;
const MAX_QTY = 1_000_000;

const name = z.string().trim().min(1).max(120);
const sku = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9._-]{0,39}$/, 'SKU may use letters, digits, ".", "_" and "-" (max 40)');
const barcode = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9-]{1,64}$/, 'Barcode may use letters, digits and "-" (max 64)')
  .nullable();
const categoryId = objectIdSchema.nullable();
const priceCents = z.number().int().nonnegative().max(MAX_PRICE_CENTS);

export const createProductSchema = z
  .object({
    name,
    sku,
    barcode: barcode.optional(),
    categoryId: categoryId.optional(),
    priceCents,
    stockQty: z.number().int().nonnegative().max(MAX_QTY).optional(),
  })
  .strict();

/** Stock is changed only through PATCH /products/:id/stock. */
export const updateProductSchema = z
  .object({
    name: name.optional(),
    sku: sku.optional(),
    barcode: barcode.optional(),
    categoryId: categoryId.optional(),
    priceCents: priceCents.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((b) => Object.keys(b).length > 0, 'Provide at least one field to update');

export const stockAdjustSchema = z
  .object({
    /** Positive to receive stock, negative to write off. */
    delta: z
      .number()
      .int()
      .min(-MAX_QTY)
      .max(MAX_QTY)
      .refine((n) => n !== 0, 'delta must not be 0'),
  })
  .strict();

const searchText = z.string().trim().min(1).max(100);

export const listQuerySchema = z
  .object({
    q: searchText.optional(),
    categoryId: objectIdSchema.optional(),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    /** Admin only: also return archived products. */
    includeArchived: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
  })
  .strict();

export const searchQuerySchema = z.object({ q: searchText }).strict();

export type CreateProductBody = z.infer<typeof createProductSchema>;
export type UpdateProductBody = z.infer<typeof updateProductSchema>;
export type StockAdjustBody = z.infer<typeof stockAdjustSchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;
export type SearchQuery = z.infer<typeof searchQuerySchema>;
