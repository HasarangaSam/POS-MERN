import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Badge, Button, Card, Input, Select } from '@/components/ui';
import { getErrorMessage, useApi } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import type { Product, ProductListQuery } from '@/types/api';
import { archiveProduct, listCategories, listProducts, updateProduct } from './catalogApi';
import { CategoriesModal } from './CategoriesModal';
import { ProductFormModal } from './ProductFormModal';
import { StockModal } from './StockModal';

export const PAGE_SIZE = 20;
/** UI hint only; there is no per-product reorder level yet. */
export const LOW_STOCK_AT = 5;

type Dialog =
  | { kind: 'create' }
  | { kind: 'edit'; product: Product }
  | { kind: 'stock'; product: Product }
  | { kind: 'categories' };

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

export function CatalogPage() {
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim(), 250);
  const [categoryId, setCategoryId] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const categories = useApi(listCategories, []);
  const categoryName = useMemo(
    () => new Map((categories.data ?? []).map((c) => [c.id, c.name])),
    [categories.data],
  );
  // Drop a filter whose category was just deleted.
  const activeCategoryId = categories.data && !categoryName.has(categoryId) ? '' : categoryId;

  const products = useApi(() => {
    const query: ProductListQuery = { page, limit: PAGE_SIZE, includeArchived: showArchived };
    if (q) query.q = q;
    if (activeCategoryId) query.categoryId = activeCategoryId;
    return listProducts(query);
  }, [q, activeCategoryId, showArchived, page]);

  const meta = products.data?.meta;
  const pageCount = meta ? Math.max(1, Math.ceil(meta.total / meta.limit)) : 1;
  const items = products.data?.items ?? [];
  // Archiving the last row of the last page leaves `page` past the end: step back.
  if (meta && !products.loading && page > pageCount) setPage(pageCount);

  function closeAndReload() {
    setDialog(null);
    products.reload();
  }

  async function toggleArchived(p: Product) {
    setActionError(null);
    if (p.isActive && !window.confirm(`Archive "${p.name}"? It will be hidden from the till.`)) {
      return;
    }
    try {
      if (p.isActive) await archiveProduct(p.id);
      else await updateProduct({ id: p.id, isActive: true });
      products.reload();
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  }

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/" className="text-sm text-primary-700 hover:underline">
            ← Home
          </Link>
          <h1 className="text-xl font-semibold">Catalog</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setDialog({ kind: 'categories' })}>
            Categories
          </Button>
          <Button onClick={() => setDialog({ kind: 'create' })}>New product</Button>
        </div>
      </header>

      <Card className="flex flex-wrap items-end gap-4">
        <div className="min-w-56 flex-1">
          <Input
            label="Search"
            type="search"
            placeholder="Name, SKU or barcode"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="min-w-48">
          <Select
            label="Category"
            value={activeCategoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All categories</option>
            {(categories.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <label className="flex h-10 items-center gap-2 text-fg">
          <input
            type="checkbox"
            className="size-4 accent-primary-600"
            checked={showArchived}
            onChange={(e) => {
              setShowArchived(e.target.checked);
              setPage(1);
            }}
          />
          Show archived
        </label>
      </Card>

      {(products.error ?? categories.error ?? actionError) && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-sm bg-danger-50 px-3 py-2 text-danger-700"
        >
          <span>{products.error ?? categories.error ?? actionError}</span>
          {(products.error ?? categories.error) && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                products.reload();
                categories.reload();
              }}
            >
              Retry
            </Button>
          )}
        </div>
      )}

      <Card padding="sm" className="overflow-x-auto" aria-busy={products.loading || undefined}>
        <table className="w-full text-left">
          <caption className="sr-only">Products</caption>
          <thead className="bg-surface-muted text-xs text-fg-muted uppercase">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">
                Product
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Category
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Price
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Stock
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((p) => (
              <tr key={p.id} className="hover:bg-surface-muted">
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2 font-medium">
                    {p.name}
                    {!p.isActive && <Badge>Archived</Badge>}
                  </div>
                  <div className="text-xs text-fg-muted">
                    {p.sku}
                    {p.barcode && ` · ${p.barcode}`}
                  </div>
                </td>
                <td className="px-3 py-2 text-fg-muted">
                  {(p.categoryId && categoryName.get(p.categoryId)) ?? '—'}
                </td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums">
                  {formatMoney(p.priceCents)}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {p.stockQty === 0 ? (
                    <Badge tone="danger">Out · 0</Badge>
                  ) : p.stockQty <= LOW_STOCK_AT ? (
                    <Badge tone="warning">Low · {p.stockQty}</Badge>
                  ) : (
                    p.stockQty
                  )}
                </td>
                <td className="px-3 py-2">
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Edit ${p.name}`}
                      onClick={() => setDialog({ kind: 'edit', product: p })}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Adjust stock for ${p.name}`}
                      onClick={() => setDialog({ kind: 'stock', product: p })}
                    >
                      Stock
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`${p.isActive ? 'Archive' : 'Restore'} ${p.name}`}
                      onClick={() => void toggleArchived(p)}
                    >
                      {p.isActive ? 'Archive' : 'Restore'}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {!products.loading && !products.error && items.length === 0 && page === 1 && (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="font-medium">No products found</p>
            <p className="text-fg-muted">
              {q || activeCategoryId
                ? 'Try a different search or category.'
                : 'Add your first product.'}
            </p>
            {!q && !activeCategoryId && (
              <Button onClick={() => setDialog({ kind: 'create' })}>New product</Button>
            )}
          </div>
        )}
        {products.loading && !products.data && (
          <p role="status" className="py-10 text-center text-fg-muted">
            Loading products…
          </p>
        )}
      </Card>

      {meta && meta.total > 0 && (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-2">
          <p className="text-fg-muted" aria-live="polite">
            {meta.total} product{meta.total === 1 ? '' : 's'} · page {meta.page} of {pageCount}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((n) => n - 1)}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= pageCount}
              onClick={() => setPage((n) => n + 1)}
            >
              Next
            </Button>
          </div>
        </nav>
      )}

      {(dialog?.kind === 'create' || dialog?.kind === 'edit') && (
        <ProductFormModal
          product={dialog.kind === 'edit' ? dialog.product : undefined}
          categories={categories.data ?? []}
          onClose={() => setDialog(null)}
          onSaved={closeAndReload}
        />
      )}
      {dialog?.kind === 'stock' && (
        <StockModal
          product={dialog.product}
          onClose={() => setDialog(null)}
          onSaved={closeAndReload}
        />
      )}
      {dialog?.kind === 'categories' && (
        <CategoriesModal
          categories={categories.data ?? []}
          onClose={() => setDialog(null)}
          onChanged={() => {
            categories.reload();
            products.reload();
          }}
        />
      )}
    </main>
  );
}
