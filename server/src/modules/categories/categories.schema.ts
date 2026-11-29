import { z } from 'zod';

export const categoryBodySchema = z
  .object({
    name: z.string().trim().min(1).max(60),
  })
  .strict();

export type CategoryBody = z.infer<typeof categoryBodySchema>;
