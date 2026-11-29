import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { loginLimiter, refreshLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { loginBodySchema } from './auth.schema';
import * as controller from './auth.controller';

export const authRouter = Router();

authRouter.post('/login', loginLimiter, validate({ body: loginBodySchema }), controller.login);
// refresh/logout authenticate via the httpOnly `rt` cookie (validated in the service).
authRouter.post('/refresh', refreshLimiter, controller.refresh);
authRouter.post('/logout', refreshLimiter, controller.logout);
authRouter.get('/me', authenticate, controller.me);
