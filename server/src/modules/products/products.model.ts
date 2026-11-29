import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

const integer = { validator: Number.isInteger, message: '{PATH} must be an integer' };

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    /** Shop-assigned code, stored uppercase. */
    sku: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
    /** Scanned code (EAN/UPC…). Optional, unique when present. */
    barcode: { type: String, default: null, trim: true, maxlength: 64 },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    priceCents: { type: Number, required: true, min: 0, validate: integer },
    stockQty: { type: Number, required: true, min: 0, default: 0, validate: integer },
    /** Archived products are hidden from the till but kept for sales history. */
    isActive: { type: Boolean, required: true, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

productSchema.index({ sku: 1 }, { unique: true });
productSchema.index(
  { barcode: 1 },
  { unique: true, partialFilterExpression: { barcode: { $type: 'string' } } },
);
productSchema.index({ isActive: 1, name: 1 });
productSchema.index({ categoryId: 1 });

export type Product = InferSchemaType<typeof productSchema>;
export type ProductDoc = HydratedDocument<Product>;
export const ProductModel = model('Product', productSchema);

export type PublicProduct = {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  categoryId: string | null;
  priceCents: number;
  stockQty: number;
  isActive: boolean;
};

export function toPublicProduct(p: ProductDoc): PublicProduct {
  return {
    id: p._id.toString(),
    name: p.name,
    sku: p.sku,
    barcode: p.barcode ?? null,
    categoryId: p.categoryId ? p.categoryId.toString() : null,
    priceCents: p.priceCents,
    stockQty: p.stockQty,
    isActive: p.isActive,
  };
}
