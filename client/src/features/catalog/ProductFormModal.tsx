import { useState, type FormEvent } from 'react';
import { Button, Input, Modal, Select } from '@/components/ui';
import { useMutation } from '@/lib/api';
import { formatMoney, parseMoneyToCents } from '@/lib/format';
import { MAX_PRICE_CENTS, MAX_QTY } from './limits';
import type { Category, Product } from '@/types/api';
import { createProduct, updateProduct } from './catalogApi';

type Props = {
  /** Omit to create a new product. */
  product?: Product | undefined;
  categories: Category[];
  onClose: () => void;
  onSaved: (product: Product) => void;
};

type Errors = Partial<Record<'name' | 'sku' | 'price' | 'stock', string>>;

function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function ProductFormModal({ product, categories, onClose, onSaved }: Props) {
  const editing = product !== undefined;
  const [name, setName] = useState(product?.name ?? '');
  const [sku, setSku] = useState(product?.sku ?? '');
  const [barcode, setBarcode] = useState(product?.barcode ?? '');
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? '');
  const [price, setPrice] = useState(product ? centsToInput(product.priceCents) : '');
  const [stock, setStock] = useState('0');
  const [errors, setErrors] = useState<Errors>({});
  const save = useMutation(async () => {
    const priceCents = parseMoneyToCents(price) ?? 0;
    const common = {
      name: name.trim(),
      sku: sku.trim(),
      barcode: barcode.trim() || null,
      categoryId: categoryId || null,
      priceCents,
    };
    return product
      ? updateProduct({ id: product.id, ...common })
      : createProduct({ ...common, stockQty: Number(stock) });
  });

  function validate(): Errors {
    const next: Errors = {};
    if (!name.trim()) next.name = 'Name is required';
    if (!sku.trim()) next.sku = 'SKU is required';
    const cents = parseMoneyToCents(price);
    if (cents === null) next.price = 'Enter a price like 120.00';
    else if (cents > MAX_PRICE_CENTS)
      next.price = `Price must be at most ${formatMoney(MAX_PRICE_CENTS)}`;
    if (!editing && (!/^\d+$/.test(stock.trim()) || Number(stock) > MAX_QTY)) {
      next.stock = `Enter a whole number up to ${MAX_QTY.toLocaleString()}`;
    }
    return next;
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    const saved = await save.run(undefined);
    if (saved) onSaved(saved);
  }

  return (
    <Modal title={editing ? 'Edit product' : 'New product'} onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
        <Input
          label="Name"
          autoFocus
          maxLength={120}
          value={name}
          error={errors.name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="SKU"
            maxLength={40}
            value={sku}
            error={errors.sku}
            onChange={(e) => setSku(e.target.value.toUpperCase())}
          />
          <Input
            label="Barcode"
            hint="Optional"
            maxLength={64}
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
          />
        </div>
        <Select label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">No category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Price (LKR)"
            inputMode="decimal"
            placeholder="0.00"
            value={price}
            error={errors.price}
            onChange={(e) => setPrice(e.target.value)}
          />
          {!editing && (
            <Input
              label="Opening stock"
              inputMode="numeric"
              value={stock}
              error={errors.stock}
              onChange={(e) => setStock(e.target.value)}
            />
          )}
        </div>

        {save.error && (
          <p role="alert" className="rounded-sm bg-danger-50 px-3 py-2 text-danger-700">
            {save.error}
          </p>
        )}

        <div className="mt-2 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={save.loading}>
            {editing ? 'Save changes' : 'Create product'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
