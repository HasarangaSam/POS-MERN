import { Router } from 'express';
import { idParamsSchema } from '../../lib/schemas';
import { authenticate, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import {
  createProductSchema,
  listQuerySchema,
  searchQuerySchema,
  stockAdjustSchema,
  updateProductSchema,
} from './products.schema';
import * as controller from './products.controller';

export const productsRouter = Router();

const admin = [authenticate, requireRole('admin')];
const byId = validate({ params: idParamsSchema });

productsRouter.get('/', authenticate, validate({ query: listQuerySchema }), controller.list);
// Must be registered before `/:id`.
productsRouter.get(
  '/search',
  authenticate,
  validate({ query: searchQuerySchema }),
  controller.search,
);
productsRouter.get('/:id', authenticate, byId, controller.getById);
productsRouter.post('/', ...admin, validate({ body: createProductSchema }), controller.create);
productsRouter.patch(
  '/:id',
  ...admin,
  byId,
  validate({ body: updateProductSchema }),
  controller.update,
);
productsRouter.delete('/:id', ...admin, byId, controller.archive);
productsRouter.patch(
  '/:id/stock',
  ...admin,
  byId,
  validate({ body: stockAdjustSchema }),
  controller.adjustStock,
);
