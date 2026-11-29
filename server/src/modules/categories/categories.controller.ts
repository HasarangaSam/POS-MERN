import type { Request, Response } from 'express';
import type { IdParams } from '../../lib/schemas';
import type { CategoryBody } from './categories.schema';
import * as categoryService from './categories.service';

export async function list(_req: Request, res: Response) {
  res.json({ data: await categoryService.list() });
}

export async function create(req: Request, res: Response) {
  res.status(201).json({ data: await categoryService.create(req.body as CategoryBody) });
}

export async function update(req: Request, res: Response) {
  const { id } = req.params as IdParams;
  res.json({ data: await categoryService.update(id, req.body as CategoryBody) });
}

export async function remove(req: Request, res: Response) {
  const { id } = req.params as IdParams;
  await categoryService.remove(id);
  res.status(204).end();
}
