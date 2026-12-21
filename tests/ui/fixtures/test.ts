import { registerOverlays } from '../pages/components/overlays';
import { DistrictPage } from '../pages/district';
import { test as base, createBdd } from 'playwright-bdd';
import { HomePage } from '../pages/home';
import { ResultsPage } from '../pages/results';

export const test = base.extend<{ home: HomePage; results: ResultsPage; district: DistrictPage }>({
  page: async ({ page }, use) => {
    await registerOverlays(page);
    await use(page);
  },
  home: async ({ page }, use) => use(new HomePage(page)),
  results: async ({ page }, use) => use(new ResultsPage(page)),
  district: async ({ page }, use) => use(new DistrictPage(page)),
});

export const { Given, When, Then } = createBdd(test);
