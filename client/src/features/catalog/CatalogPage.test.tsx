import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatMoney } from '@/lib/format';
import type { Category, Product } from '@/types/api';
import { CatalogPage } from './CatalogPage';
import * as catalogApi from './catalogApi';

vi.mock('./catalogApi', () => ({
  listCategories: vi.fn(),
  createCategory: vi.fn(),
  renameCategory: vi.fn(),
  deleteCategory: vi.fn(),
  listProducts: vi.fn(),
  getProduct: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  archiveProduct: vi.fn(),
  adjustStock: vi.fn(),
}));
const mocked = vi.mocked(catalogApi);

const pens: Category = { id: 'c1', name: 'Pens' };
const pen: Product = {
  id: 'p1',
  name: 'Blue pen',
  sku: 'PEN-1',
  barcode: '4800001',
  categoryId: 'c1',
  priceCents: 15000,
  stockQty: 3,
  isActive: true,
};
const ruler: Product = {
  ...pen,
  id: 'p2',
  name: 'Ruler',
  sku: 'RUL-1',
  barcode: null,
  categoryId: null,
  stockQty: 50,
};

function apiError(status: number, message: string) {
  const config = { headers: {} } as InternalAxiosRequestConfig;
  const response = { status, data: { error: { code: 'CONFLICT', message } } } as AxiosResponse;
  return new AxiosError(String(status), undefined, config, {}, response);
}

function renderPage() {
  render(
    <MemoryRouter>
      <CatalogPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocked.listCategories.mockResolvedValue([pens]);
  mocked.getProduct.mockResolvedValue(pen);
  mocked.listProducts.mockResolvedValue({
    items: [pen, ruler],
    meta: { page: 1, limit: 20, total: 2 },
  });
});

describe('CatalogPage', () => {
  it('lists products with price, category and a low-stock badge', async () => {
    renderPage();
    const row = (await screen.findByText('Blue pen')).closest('tr');
    expect(row).not.toBeNull();
    const cells = within(row as HTMLElement);
    // Intl output may contain a non-breaking space; Testing Library normalises the DOM side only.
    expect(cells.getByText(formatMoney(15000).replace(/\s+/g, ' '))).toBeInTheDocument();
    expect(await cells.findByText('Pens')).toBeInTheDocument();
    expect(cells.getByText('Low · 3')).toBeInTheDocument();
    expect(screen.getByText(/2 products · page 1 of 1/)).toBeInTheDocument();
    expect(mocked.listProducts).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
      includeArchived: false,
    });
  });

  it('shows an empty state', async () => {
    mocked.listProducts.mockResolvedValue({ items: [], meta: { page: 1, limit: 20, total: 0 } });
    renderPage();
    expect(await screen.findByText('No products found')).toBeInTheDocument();
  });

  it('shows a load error with retry', async () => {
    mocked.listProducts.mockRejectedValueOnce(apiError(500, 'Database unavailable'));
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Database unavailable');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Blue pen')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('creates a product, sending the price in cents', async () => {
    mocked.createProduct.mockResolvedValue({ ...pen, id: 'p3' });
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Blue pen');

    await user.click(screen.getAllByRole('button', { name: 'New product' })[0] as HTMLElement);
    const dialog = screen.getByRole('dialog', { name: 'New product' });
    const form = within(dialog);
    expect(form.getByLabelText('Name')).toHaveFocus();

    await user.type(form.getByLabelText('Name'), 'Red pen');
    await user.type(form.getByLabelText('SKU'), 'pen-red');
    await user.selectOptions(form.getByLabelText('Category'), 'c1');
    await user.type(form.getByLabelText('Price (LKR)'), '1,250.50');
    await user.clear(form.getByLabelText('Opening stock'));
    await user.type(form.getByLabelText('Opening stock'), '12');
    await user.click(form.getByRole('button', { name: 'Create product' }));

    expect(mocked.createProduct).toHaveBeenCalledWith({
      name: 'Red pen',
      sku: 'PEN-RED',
      barcode: null,
      categoryId: 'c1',
      priceCents: 125050,
      stockQty: 12,
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mocked.listProducts).toHaveBeenCalledTimes(2);
  });

  it('validates the form and shows server conflicts', async () => {
    mocked.createProduct.mockRejectedValue(apiError(409, 'Another product already uses this SKU'));
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Blue pen');
    await user.click(screen.getAllByRole('button', { name: 'New product' })[0] as HTMLElement);
    const form = within(screen.getByRole('dialog'));

    await user.click(form.getByRole('button', { name: 'Create product' }));
    expect(form.getByText('Name is required')).toBeInTheDocument();
    expect(form.getByText('Enter a price like 120.00')).toBeInTheDocument();
    expect(mocked.createProduct).not.toHaveBeenCalled();

    await user.type(form.getByLabelText('Name'), 'Dup');
    await user.type(form.getByLabelText('SKU'), 'PEN-1');
    await user.type(form.getByLabelText('Price (LKR)'), '10');
    await user.click(form.getByRole('button', { name: 'Create product' }));
    expect(await form.findByRole('alert')).toHaveTextContent('already uses this SKU');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('writes off stock using the live figure, not the stale table row', async () => {
    // The row says 3, but 10 were received elsewhere since the table loaded.
    mocked.getProduct.mockResolvedValue({ ...pen, stockQty: 13 });
    mocked.adjustStock.mockResolvedValue({ ...pen, stockQty: 9 });
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Adjust stock for Blue pen' }));
    const dialog = screen.getByRole('dialog');
    const form = within(dialog);
    await waitFor(() => expect(dialog).toHaveTextContent('In stock now: 13'));

    await user.selectOptions(form.getByLabelText('Change'), 'remove');
    await user.type(form.getByLabelText('Quantity'), '4');
    await user.click(form.getByRole('button', { name: 'Update stock' }));
    expect(mocked.adjustStock).toHaveBeenCalledWith({ id: 'p1', delta: -4 });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows the server refusal and refreshes the stock figure', async () => {
    mocked.getProduct
      .mockResolvedValueOnce({ ...pen, stockQty: 3 })
      .mockResolvedValueOnce({ ...pen, stockQty: 1 });
    mocked.adjustStock.mockRejectedValue(apiError(409, 'Not enough stock to remove that many'));
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Adjust stock for Blue pen' }));
    const dialog = screen.getByRole('dialog');
    const form = within(dialog);

    await user.selectOptions(form.getByLabelText('Change'), 'remove');
    await user.type(form.getByLabelText('Quantity'), '2');
    await user.click(form.getByRole('button', { name: 'Update stock' }));
    expect(await form.findByRole('alert')).toHaveTextContent('Not enough stock');
    await waitFor(() => expect(dialog).toHaveTextContent('In stock now: 1'));
    expect(mocked.getProduct).toHaveBeenCalledTimes(2);
  });

  it('rejects a zero quantity and a price above the cap without calling the server', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Adjust stock for Blue pen' }));
    let form = within(screen.getByRole('dialog'));
    await user.type(form.getByLabelText('Quantity'), '0');
    await user.click(form.getByRole('button', { name: 'Update stock' }));
    expect(form.getByText(/Enter a whole number from 1/)).toBeInTheDocument();
    expect(mocked.adjustStock).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');

    await user.click(screen.getAllByRole('button', { name: 'New product' })[0] as HTMLElement);
    form = within(screen.getByRole('dialog'));
    await user.type(form.getByLabelText('Name'), 'Gold pen');
    await user.type(form.getByLabelText('SKU'), 'GOLD');
    await user.type(form.getByLabelText('Price (LKR)'), '1000000.01');
    await user.click(form.getByRole('button', { name: 'Create product' }));
    expect(form.getByText(/Price must be at most/)).toBeInTheDocument();
    expect(mocked.createProduct).not.toHaveBeenCalled();
  });

  it('clears the category filter when that category is deleted', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    mocked.deleteCategory.mockResolvedValue();
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Blue pen');
    const filter = screen.getAllByLabelText('Category')[0] as HTMLSelectElement;
    await waitFor(() =>
      expect(within(filter).getByRole('option', { name: 'Pens' })).toBeInTheDocument(),
    );
    await user.selectOptions(filter, 'c1');
    await waitFor(() =>
      expect(mocked.listProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ categoryId: 'c1' }),
      ),
    );

    mocked.listCategories.mockResolvedValue([]);
    await user.click(screen.getByRole('button', { name: 'Categories' }));
    await user.click(screen.getByRole('button', { name: 'Delete Pens' }));

    await waitFor(() => expect(filter).toHaveValue(''));
    await waitFor(() =>
      expect(mocked.listProducts).toHaveBeenLastCalledWith({
        page: 1,
        limit: 20,
        includeArchived: false,
      }),
    );
  });

  it('steps back a page when the last row of the last page is archived', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    mocked.archiveProduct.mockResolvedValue();
    mocked.listProducts.mockImplementation(async ({ page = 1 }) =>
      page === 2
        ? { items: [ruler], meta: { page: 2, limit: 20, total: 21 } }
        : { items: [pen], meta: { page: 1, limit: 20, total: 21 } },
    );
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Blue pen');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Ruler');

    mocked.listProducts.mockImplementation(async ({ page = 1 }) =>
      page === 2
        ? { items: [], meta: { page: 2, limit: 20, total: 20 } }
        : { items: [pen], meta: { page: 1, limit: 20, total: 20 } },
    );
    await user.click(screen.getByRole('button', { name: 'Archive Ruler' }));

    expect(await screen.findByText('Blue pen')).toBeInTheDocument();
    expect(screen.getByText(/page 1 of 1/)).toBeInTheDocument();
    expect(screen.queryByText('No products found')).not.toBeInTheDocument();
  });

  it('archives after confirmation', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    mocked.archiveProduct.mockResolvedValue();
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Archive Blue pen' }));
    expect(confirm).toHaveBeenCalled();
    expect(mocked.archiveProduct).toHaveBeenCalledWith('p1');
    confirm.mockRestore();
  });

  it('closes a dialog on Escape and returns focus to the opener', async () => {
    const user = userEvent.setup();
    renderPage();
    const edit = await screen.findByRole('button', { name: 'Edit Blue pen' });
    await user.click(edit);
    expect(screen.getByRole('dialog', { name: 'Edit product' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('Blue pen');
    expect(screen.getByLabelText('Price (LKR)')).toHaveValue('150.00');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(edit).toHaveFocus();
  });

  it('shows why a category cannot be deleted', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    mocked.deleteCategory.mockRejectedValue(
      apiError(409, 'Move the products in this category (including archived ones) first'),
    );
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Blue pen');
    await user.click(screen.getByRole('button', { name: 'Categories' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Categories' }));
    await user.click(dialog.getByRole('button', { name: 'Delete Pens' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('including archived ones');
  });
});
