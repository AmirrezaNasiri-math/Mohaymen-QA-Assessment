import { expect } from '@playwright/test';
import { catalogueBrand, productSearch } from '../data/products';
import { When, Then } from '../fixtures/test';

When('I retrieve the product catalogue', async ({ client, state }) => {
  state.catalogue = await client.list();
});

Then('I see the names of products by the selected brand', async ({ state }) => {
  const brand = catalogueBrand;
  const names = state.catalogue.filter(p => p.brand === brand).map(p => p.name);
  expect(names.length).toBeGreaterThan(0);
  console.log(brand, names);
});

When('I search for products using the selected term', async ({ client, state }) => {
  state.results = await client.search(productSearch.query);
});

Then('the search returns all and only products in the expected category', async ({ state }) => {
  const normalize = (value: string) => value.toLowerCase().replace(/[- ]/g, '');
  const expected = state.catalogue.filter(p => normalize(p.category.category) === normalize(productSearch.category));
  expect(expected.length).toBeGreaterThan(0);
  expect(state.results).toHaveLength(expected.length);
  expect(state.results).toEqual(expect.arrayContaining(expected));
  console.log(JSON.stringify(state.results, null, 2));
});
