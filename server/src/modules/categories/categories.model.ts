import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

/** Case-insensitive comparison for category names ("Pens" == "pens"). */
export const NAME_COLLATION = { locale: 'en', strength: 2 } as const;

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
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

categorySchema.index({ name: 1 }, { unique: true, collation: NAME_COLLATION });

export type Category = InferSchemaType<typeof categorySchema>;
export type CategoryDoc = HydratedDocument<Category>;
export const CategoryModel = model('Category', categorySchema);

export type PublicCategory = { id: string; name: string };

export function toPublicCategory(c: CategoryDoc): PublicCategory {
  return { id: c._id.toString(), name: c.name };
}
