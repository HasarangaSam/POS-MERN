import { useState, type FormEvent } from 'react';
import { AxiosError } from 'axios';
import { Button, Input, Modal, Select } from '@/components/ui';
import { getErrorMessage, useApi } from '@/lib/api';
import type { Product } from '@/types/api';
import { adjustStock, getProduct } from './catalogApi';
import { MAX_QTY } from './limits';

type Props = {
  product: Product;
  onClose: () => void;
  onSaved: (product: Product) => void;
};

export function StockModal({ product, onClose, onSaved }: Props) {
  const [mode, setMode] = useState<'receive' | 'remove'>('receive');
  const [qty, setQty] = useState('');
  const [inputError, setInputError] = useState<string>();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // The table row may be stale; show the live figure. The server is the real guard.
  const live = useApi(() => getProduct(product.id), [product.id]);
  const stockQty = live.data?.stockQty ?? product.stockQty;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const n = Number(qty.trim());
    if (!/^\d+$/.test(qty.trim()) || n === 0 || n > MAX_QTY) {
      setInputError(`Enter a whole number from 1 to ${MAX_QTY.toLocaleString()}`);
      return;
    }
    setInputError(undefined);
    setSaveError(null);
    setSaving(true);
    try {
      onSaved(await adjustStock({ id: product.id, delta: mode === 'receive' ? n : -n }));
    } catch (err) {
      setSaveError(getErrorMessage(err));
      // Not enough stock: someone else changed it, so refresh the figure.
      if (err instanceof AxiosError && err.response?.status === 409) live.reload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={`Adjust stock: ${product.name}`} onClose={onClose} className="max-w-sm">
      <p className="mb-4 text-fg-muted" aria-live="polite">
        In stock now: <span className="font-semibold text-fg tabular-nums">{stockQty}</span>
      </p>
      <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
        <Select
          label="Change"
          value={mode}
          onChange={(e) => setMode(e.target.value === 'remove' ? 'remove' : 'receive')}
        >
          <option value="receive">Receive stock (+)</option>
          <option value="remove">Write off (−)</option>
        </Select>
        <Input
          label="Quantity"
          inputMode="numeric"
          autoFocus
          value={qty}
          error={inputError}
          onChange={(e) => setQty(e.target.value)}
        />
        {saveError && (
          <p role="alert" className="rounded-sm bg-danger-50 px-3 py-2 text-danger-700">
            {saveError}
          </p>
        )}
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Update stock
          </Button>
        </div>
      </form>
    </Modal>
  );
}
