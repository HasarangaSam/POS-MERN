import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app';
import { useTestDb } from '../../test/db';
import { bearer } from '../../test/auth';
import { ProductModel } from '../products/products.model';
import { CategoryModel } from './categories.model';

useTestDb();
const app = createApp();
const ADMIN = bearer('admin');
const CASHIER = bearer('cashier');
const MISSING_ID = '64b0000000000000000000ff';

describe('GET /categories', () => {
  it('lists categories alphabetically, case-insensitively, for any role', async () => {
    await CategoryModel.create([{ name: 'pens' }, { name: 'Art' }, { name: 'Notebooks' }]);
    const res = await request(app).get('/api/v1/categories').set('Authorization', CASHIER);
    expect(res.status).toBe(200);
    expect(res.body.data.map((c: { name: string }) => c.name)).toEqual([
      'Art',
      'Notebooks',
      'pens',
    ]);
    expect(res.body.data[0]).toEqual({ id: expect.any(String), name: 'Art' });
  });

  it('401s without a token and 400s on any query parameter', async () => {
    expect((await request(app).get('/api/v1/categories')).status).toBe(401);
    const res = await request(app).get('/api/v1/categories?name=x').set('Authorization', CASHIER);
    expect(res.status).toBe(400);
  });
});

describe('POST /categories', () => {
  it('creates a category (admin)', async () => {
    const res = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', ADMIN)
      .send({ name: '  Paper  ' });
    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ id: expect.any(String), name: 'Paper' });
  });

  it('409s on a duplicate name regardless of case', async () => {
    await CategoryModel.create({ name: 'Paper' });
    const res = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', ADMIN)
      .send({ name: 'PAPER' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('400s on a bad body or unknown keys', async () => {
    for (const body of [{}, { name: '' }, { name: 'x'.repeat(61) }, { name: 'A', extra: 1 }]) {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', ADMIN)
        .send(body);
      expect(res.status).toBe(400);
    }
  });

  it('403s for a cashier', async () => {
    const res = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', CASHIER)
      .send({ name: 'Paper' });
    expect(res.status).toBe(403);
  });
});

describe('PATCH /categories/:id', () => {
  it('renames, 404s when missing, 409s on a clash, 400s on a bad id', async () => {
    const [a] = await CategoryModel.create([{ name: 'Pens' }, { name: 'Paper' }]);
    const url = `/api/v1/categories/${a?.id as string}`;

    const ok = await request(app)
      .patch(url)
      .set('Authorization', ADMIN)
      .send({ name: 'Pens & Pencils' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.name).toBe('Pens & Pencils');

    const clash = await request(app).patch(url).set('Authorization', ADMIN).send({ name: 'paper' });
    expect(clash.status).toBe(409);

    const missing = await request(app)
      .patch(`/api/v1/categories/${MISSING_ID}`)
      .set('Authorization', ADMIN)
      .send({ name: 'X' });
    expect(missing.status).toBe(404);

    const badId = await request(app)
      .patch('/api/v1/categories/not-an-id')
      .set('Authorization', ADMIN)
      .send({ name: 'X' });
    expect(badId.status).toBe(400);
  });
});

describe('DELETE /categories/:id', () => {
  it('deletes an empty category, then 404s', async () => {
    const cat = await CategoryModel.create({ name: 'Old' });
    const url = `/api/v1/categories/${cat.id as string}`;
    expect((await request(app).delete(url).set('Authorization', ADMIN)).status).toBe(204);
    expect((await request(app).delete(url).set('Authorization', ADMIN)).status).toBe(404);
  });

  it('409s while products (even archived ones) use it', async () => {
    const cat = await CategoryModel.create({ name: 'Pens' });
    await ProductModel.create({
      name: 'Blue pen',
      sku: 'PEN-1',
      categoryId: cat._id,
      priceCents: 100,
      isActive: false,
    });
    const res = await request(app)
      .delete(`/api/v1/categories/${cat.id as string}`)
      .set('Authorization', ADMIN);
    expect(res.status).toBe(409);
    expect(await CategoryModel.countDocuments()).toBe(1);
  });

  it('403s for a cashier', async () => {
    const cat = await CategoryModel.create({ name: 'Pens' });
    const res = await request(app)
      .delete(`/api/v1/categories/${cat.id as string}`)
      .set('Authorization', CASHIER);
    expect(res.status).toBe(403);
  });
});
