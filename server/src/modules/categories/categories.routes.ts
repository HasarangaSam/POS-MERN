import { Router } from 'express';
import { emptyQuerySchema, idParamsSchema } from '../../lib/schemas';
import { authenticate, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { categoryBodySchema } from './categories.schema';
import * as controller from './categories.controller';

export const categoriesRouter = Router();

const admin = [authenticate, requireRole('admin')];

categoriesRouter.get('/', authenticate, validate({ query: emptyQuerySchema }), controller.list);
categoriesRouter.post('/', ...admin, validate({ body: categoryBodySchema }), controller.create);
categoriesRouter.patch(
  '/:id',
  ...admin,
  validate({ params: idParamsSchema, body: categoryBodySchema }),
  controller.update,
);
categoriesRouter.delete('/:id', ...admin, validate({ params: idParamsSchema }), controller.remove);
