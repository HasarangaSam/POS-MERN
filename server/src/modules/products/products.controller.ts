import type { Request, Response } from 'express';
import type { IdParams } from '../../lib/schemas';
import { getAuth } from '../../middleware/auth';
import type {
  CreateProductBody,
  ListQuery,
  SearchQuery,
  StockAdjustBody,
  UpdateProductBody,
} from './products.schema';
import * as productService from './products.service';

export async function list(_req: Request, res: Response) {
  const { role } = getAuth(res.locals);
  const { items, page, limit, total } = await productService.list(
    res.locals.query as ListQuery,
    role,
  );
  res.json({ data: items, meta: { page, limit, total } });
}

export async function search(_req: Request, res: Response) {
  res.json({ data: await productService.search(res.locals.query as SearchQuery) });
}

export async function getById(req: Request, res: Response) {
  const { id } = req.params as IdParams;
  res.json({ data: await productService.getById(id, getAuth(res.locals).role) });
}

export async function create(req: Request, res: Response) {
  res.status(201).json({ data: await productService.create(req.body as CreateProductBody) });
}

export async function update(req: Request, res: Response) {
  const { id } = req.params as IdParams;
  res.json({ data: await productService.update(id, req.body as UpdateProductBody) });
}

export async function archive(req: Request, res: Response) {
  const { id } = req.params as IdParams;
  await productService.archive(id);
  res.status(204).end();
}

export async function adjustStock(req: Request, res: Response) {
  const { id } = req.params as IdParams;
  res.json({ data: await productService.adjustStock(id, req.body as StockAdjustBody) });
}
