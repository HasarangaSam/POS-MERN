import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app';
import { useTestDb } from '../../test/db';
import { bearer } from '../../test/auth';
import { CategoryModel } from '../categories/categories.model';
import type { Types } from 'mongoose';
import { ProductModel, type ProductDoc } from './products.model';

useTestDb();
const app = createApp();
const ADMIN = bearer('admin');
const CASHIER = bearer('cashier');
const MISSING_ID = '64b0000000000000000000ff';

type SeedProduct = {
  name: string;
  sku: string;
  barcode?: string;
  priceCents?: number;
  stockQty?: number;
  isActive?: boolean;
  categoryId?: Types.ObjectId;
};

function seed(rows: SeedProduct[]): Promise<ProductDoc[]> {
  return ProductModel.create(rows.map((r) => ({ priceCents: 100, ...r })));
}

const names = (res: request.Response) => (res.body.data as { name: string }[]).map((p) => p.name);

describe('POST /products', () => {
  it('creates a product with normalised fields (admin)', async () => {
    const cat = await CategoryModel.create({ name: 'Pens' });
    const res = await request(app).post('/api/v1/products').set('Authorization', ADMIN).send({
      name: ' Blue gel pen ',
      sku: 'pen-blue-01',
      barcode: '4800001234567',
      categoryId: cat.id,
      priceCents: 15000,
      stockQty: 40,
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({
      id: expect.any(String),
      name: 'Blue gel pen',
      sku: 'PEN-BLUE-01',
      barcode: '4800001234567',
      categoryId: cat.id,
      priceCents: 15000,
      stockQty: 40,
      isActive: true,
    });
  });

  it('defaults barcode, category and stock', async () => {
    const res = await request(app)
      .post('/api/v1/products')
      .set('Authorization', ADMIN)
      .send({ name: 'Eraser', sku: 'ERS-1', priceCents: 5000 });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ barcode: null, categoryId: null, stockQty: 0 });
  });

  it('400s on bad money, unknown keys, injection and an unknown category', async () => {
    const base = { name: 'Pen', sku: 'P1', priceCents: 100 };
    const bad = [
      { ...base, priceCents: 1.5 },
      { ...base, priceCents: -1 },
      { ...base, priceCents: '100' },
      { ...base, stockQty: -1 },
      { ...base, sku: 'has space' },
      { ...base, name: { $gt: '' } },
      { ...base, isActive: false },
      { ...base, categoryId: 'nope' },
      { ...base, categoryId: MISSING_ID },
    ];
    for (const body of bad) {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', ADMIN)
        .send(body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('409s on a duplicate SKU or barcode', async () => {
    await seed([{ name: 'Pen', sku: 'P1', barcode: '111' }]);
    const sku = await request(app)
      .post('/api/v1/products')
      .set('Authorization', ADMIN)
      .send({ name: 'Other', sku: 'p1', priceCents: 1 });
    expect(sku.status).toBe(409);
    expect(sku.body.error.message).toMatch(/SKU/);

    const code = await request(app)
      .post('/api/v1/products')
      .set('Authorization', ADMIN)
      .send({ name: 'Other', sku: 'P2', barcode: '111', priceCents: 1 });
    expect(code.status).toBe(409);
    expect(code.body.error.message).toMatch(/barcode/);
  });

  it('allows many products without a barcode', async () => {
    for (const sku of ['A1', 'A2']) {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', ADMIN)
        .send({ name: sku, sku, priceCents: 1, barcode: null });
      expect(res.status).toBe(201);
    }
  });

  it('401s without a token and 403s for a cashier', async () => {
    const body = { name: 'Pen', sku: 'P1', priceCents: 100 };
    expect((await request(app).post('/api/v1/products').send(body)).status).toBe(401);
    const res = await request(app)
      .post('/api/v1/products')
      .set('Authorization', CASHIER)
      .send(body);
    expect(res.status).toBe(403);
  });
});

describe('GET /products', () => {
  it('paginates active products alphabetically with meta', async () => {
    await seed([
      { name: 'charcoal', sku: 'C1' },
      { name: 'Binder', sku: 'B1' },
      { name: 'Archived', sku: 'X1', isActive: false },
      { name: 'Album', sku: 'A1' },
    ]);
    const res = await request(app)
      .get('/api/v1/products?page=1&limit=2')
      .set('Authorization', CASHIER);
    expect(res.status).toBe(200);
    expect(names(res)).toEqual(['Album', 'Binder']);
    expect(res.body.meta).toEqual({ page: 1, limit: 2, total: 3 });

    const page2 = await request(app)
      .get('/api/v1/products?page=2&limit=2')
      .set('Authorization', CASHIER);
    expect(names(page2)).toEqual(['charcoal']);
  });

  it('filters by text and category', async () => {
    const cat = await CategoryModel.create({ name: 'Pens' });
    await seed([
      { name: 'Blue pen', sku: 'PEN-B', categoryId: cat._id },
      { name: 'Red pen', sku: 'PEN-R' },
      { name: 'Ruler (30cm)', sku: 'RUL-30' },
    ]);
    const q = await request(app).get('/api/v1/products?q=PEN').set('Authorization', CASHIER);
    expect(names(q)).toEqual(['Blue pen', 'Red pen']);

    const both = await request(app)
      .get(`/api/v1/products?q=pen&categoryId=${cat.id as string}`)
      .set('Authorization', CASHIER);
    expect(names(both)).toEqual(['Blue pen']);

    // Regex metacharacters are matched literally.
    const literal = await request(app).get('/api/v1/products?q=(30').set('Authorization', CASHIER);
    expect(names(literal)).toEqual(['Ruler (30cm)']);
    const dot = await request(app).get('/api/v1/products?q=.*').set('Authorization', CASHIER);
    expect(names(dot)).toEqual([]);
  });

  it('includes archived products for an admin only', async () => {
    await seed([
      { name: 'Live', sku: 'L1' },
      { name: 'Gone', sku: 'G1', isActive: false },
    ]);
    const admin = await request(app)
      .get('/api/v1/products?includeArchived=true')
      .set('Authorization', ADMIN);
    expect(names(admin)).toEqual(['Gone', 'Live']);

    const cashier = await request(app)
      .get('/api/v1/products?includeArchived=true')
      .set('Authorization', CASHIER);
    expect(cashier.status).toBe(403);
  });

  it('400s on a bad query and 401s without a token', async () => {
    for (const qs of ['limit=0', 'limit=101', 'page=0', 'categoryId=x', 'foo=1', 'q=a&q=b']) {
      const res = await request(app).get(`/api/v1/products?${qs}`).set('Authorization', CASHIER);
      expect(res.status, qs).toBe(400);
    }
    expect((await request(app).get('/api/v1/products')).status).toBe(401);
  });
});

describe('GET /products/search', () => {
  it('puts an exact barcode/SKU hit first, active only, max 10', async () => {
    await seed([
      ...Array.from({ length: 12 }, (_, i) => ({
        name: `A4 paper ream ${String(i).padStart(2, '0')}`,
        sku: `PAP-${i}`,
      })),
      { name: 'Zebra highlighter', sku: 'HL-1', barcode: 'A4' },
      { name: 'A4 archived', sku: 'OLD-1', isActive: false },
    ]);
    const res = await request(app)
      .get('/api/v1/products/search?q=A4')
      .set('Authorization', CASHIER);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(10);
    expect(res.body.data[0].name).toBe('Zebra highlighter');
    expect(names(res)).not.toContain('A4 archived');
    expect(names(res).slice(1, 3)).toEqual(['A4 paper ream 00', 'A4 paper ream 01']);
  });

  it('matches SKU by prefix', async () => {
    await seed([{ name: 'Stapler', sku: 'STP-100' }]);
    const res = await request(app)
      .get('/api/v1/products/search?q=stp')
      .set('Authorization', CASHIER);
    expect(names(res)).toEqual(['Stapler']);
  });

  it('400s without q', async () => {
    for (const qs of ['', '?q=', '?q=%20']) {
      const res = await request(app)
        .get(`/api/v1/products/search${qs}`)
        .set('Authorization', CASHIER);
      expect(res.status).toBe(400);
    }
  });
});

describe('GET /products/:id', () => {
  it('returns a product; hides archived ones from cashiers', async () => {
    const [live, gone] = await seed([
      { name: 'Live', sku: 'L1' },
      { name: 'Gone', sku: 'G1', isActive: false },
    ]);
    const ok = await request(app)
      .get(`/api/v1/products/${live?.id as string}`)
      .set('Authorization', CASHIER);
    expect(ok.status).toBe(200);
    expect(ok.body.data.name).toBe('Live');

    const goneUrl = `/api/v1/products/${gone?.id as string}`;
    expect((await request(app).get(goneUrl).set('Authorization', CASHIER)).status).toBe(404);
    expect((await request(app).get(goneUrl).set('Authorization', ADMIN)).status).toBe(200);
    expect(
      (await request(app).get(`/api/v1/products/${MISSING_ID}`).set('Authorization', ADMIN)).status,
    ).toBe(404);
  });
});

describe('PATCH /products/:id', () => {
  it('updates fields, can clear barcode/category and restore an archived product', async () => {
    const cat = await CategoryModel.create({ name: 'Pens' });
    const [p] = await seed([
      { name: 'Pen', sku: 'P1', barcode: '111', categoryId: cat._id, isActive: false },
    ]);
    const res = await request(app)
      .patch(`/api/v1/products/${p?.id as string}`)
      .set('Authorization', ADMIN)
      .send({ priceCents: 250, barcode: null, categoryId: null, isActive: true });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      priceCents: 250,
      barcode: null,
      categoryId: null,
      isActive: true,
      name: 'Pen',
    });
  });

  it('rejects stockQty, an empty body and a duplicate SKU', async () => {
    const [p] = await seed([
      { name: 'Pen', sku: 'P1' },
      { name: 'Pencil', sku: 'P2' },
    ]);
    const url = `/api/v1/products/${p?.id as string}`;
    expect(
      (await request(app).patch(url).set('Authorization', ADMIN).send({ stockQty: 5 })).status,
    ).toBe(400);
    expect((await request(app).patch(url).set('Authorization', ADMIN).send({})).status).toBe(400);
    expect(
      (await request(app).patch(url).set('Authorization', ADMIN).send({ sku: 'p2' })).status,
    ).toBe(409);
  });

  it('404s when missing and 403s for a cashier', async () => {
    const missing = await request(app)
      .patch(`/api/v1/products/${MISSING_ID}`)
      .set('Authorization', ADMIN)
      .send({ name: 'X' });
    expect(missing.status).toBe(404);
    const [p] = await seed([{ name: 'Pen', sku: 'P1' }]);
    const denied = await request(app)
      .patch(`/api/v1/products/${p?.id as string}`)
      .set('Authorization', CASHIER)
      .send({ priceCents: 1 });
    expect(denied.status).toBe(403);
  });
});

describe('DELETE /products/:id', () => {
  it('archives (soft delete) idempotently', async () => {
    const [p] = await seed([{ name: 'Pen', sku: 'P1' }]);
    const url = `/api/v1/products/${p?.id as string}`;
    expect((await request(app).delete(url).set('Authorization', ADMIN)).status).toBe(204);
    expect((await request(app).delete(url).set('Authorization', ADMIN)).status).toBe(204);
    const row = await ProductModel.findById(p?._id);
    expect(row?.isActive).toBe(false);
  });

  it('404s when missing and 403s for a cashier', async () => {
    expect(
      (await request(app).delete(`/api/v1/products/${MISSING_ID}`).set('Authorization', ADMIN))
        .status,
    ).toBe(404);
    const [p] = await seed([{ name: 'Pen', sku: 'P1' }]);
    expect(
      (
        await request(app)
          .delete(`/api/v1/products/${p?.id as string}`)
          .set('Authorization', CASHIER)
      ).status,
    ).toBe(403);
  });
});

describe('PATCH /products/:id/stock', () => {
  it('adds and removes stock but never below zero', async () => {
    const [p] = await seed([{ name: 'Pen', sku: 'P1', stockQty: 5 }]);
    const url = `/api/v1/products/${p?.id as string}/stock`;

    const add = await request(app).patch(url).set('Authorization', ADMIN).send({ delta: 10 });
    expect(add.status).toBe(200);
    expect(add.body.data.stockQty).toBe(15);

    const tooMany = await request(app).patch(url).set('Authorization', ADMIN).send({ delta: -16 });
    expect(tooMany.status).toBe(409);
    expect(tooMany.body.error.code).toBe('INSUFFICIENT_STOCK');

    const all = await request(app).patch(url).set('Authorization', ADMIN).send({ delta: -15 });
    expect(all.body.data.stockQty).toBe(0);
  });

  it('stays consistent under concurrent removals', async () => {
    const [p] = await seed([{ name: 'Pen', sku: 'P1', stockQty: 3 }]);
    const url = `/api/v1/products/${p?.id as string}/stock`;
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app).patch(url).set('Authorization', ADMIN).send({ delta: -1 }),
      ),
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(3);
    expect((await ProductModel.findById(p?._id))?.stockQty).toBe(0);
  });

  it('400s on a bad delta, 404s when missing, 403s for a cashier', async () => {
    const [p] = await seed([{ name: 'Pen', sku: 'P1', stockQty: 5 }]);
    const url = `/api/v1/products/${p?.id as string}/stock`;
    for (const body of [
      {},
      { delta: 0 },
      { delta: 1.5 },
      { delta: '1' },
      { delta: 1, reason: 'x' },
    ]) {
      expect((await request(app).patch(url).set('Authorization', ADMIN).send(body)).status).toBe(
        400,
      );
    }
    const missing = await request(app)
      .patch(`/api/v1/products/${MISSING_ID}/stock`)
      .set('Authorization', ADMIN)
      .send({ delta: 1 });
    expect(missing.status).toBe(404);
    expect(
      (await request(app).patch(url).set('Authorization', CASHIER).send({ delta: 1 })).status,
    ).toBe(403);
  });
});
