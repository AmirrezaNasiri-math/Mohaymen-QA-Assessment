import { z } from 'zod';

const product = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  price: z.string().min(1),
  brand: z.string().min(1),
  category: z.object({
    usertype: z.object({ usertype: z.string().min(1) }),
    category: z.string().min(1),
  }),
});
export const productsPayload = z.object({ responseCode: z.literal(200), products: z.array(product).min(1) });
export type Product = z.infer<typeof product>;
