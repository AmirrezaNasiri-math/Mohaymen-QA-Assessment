import { test as base, createBdd } from 'playwright-bdd';
import type { Product } from '../schemas/product';
import { Products } from '../clients/products';

type State = { catalogue: Product[]; results: Product[] };
export const test = base.extend<{ client: Products; state: State }>({
  client: async ({ request }, use) => use(new Products(request)),
  state: async ({}, use) => use({ catalogue: [], results: [] }),
});
export const { When, Then } = createBdd(test);
