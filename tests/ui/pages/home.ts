import { expect } from '@playwright/test';
import { BasePage } from './basepage';
import { CurrencyDialog } from './components/currency';
import { DatePickerDialog } from './components/dates';
import { OccupancyDialog, type Party } from './components/occupancy';
import { prepareSearch } from '../utils/search-request';

export class HomePage extends BasePage {
  readonly currency = new CurrencyDialog(this.page);
  readonly dates = new DatePickerDialog(this.page);
  readonly occupancy = new OccupancyDialog(this.page);
  private readonly destination = this.page.locator('input[name="ss"]');

  async open() {
    await this.page.goto('/', { waitUntil: 'domcontentloaded', timeout: 45_000 });
    await expect(this.destination).toBeVisible({ timeout: 40_000 });
  }

  async chooseDestination({ city, option: name, value }: { city: string; option: RegExp; value: RegExp }) {
    const option = this.page.getByRole('option', { name });
    await expect(async () => {
      await this.click(this.destination);
      await this.destination.fill('');
      await this.destination.pressSequentially(city, { delay: 100 });
      await expect(option).toBeVisible({ timeout: 6000 });
    }).toPass({ timeout: 30_000 });
    await this.click(option);
    await expect(this.destination).toHaveValue(value);
  }

  async search(party: Party, expectedCity: RegExp) {
    const map = this.page.getByRole('checkbox', { name: /results will be shown on the map|show on map/i });
    if (await map.count() && await map.isChecked()) {
      await this.click(this.page.locator('label').filter({ hasText: /shown on the map|show on map/i }));
      await expect(map).not.toBeChecked();
    }
    const checkDestination = await prepareSearch(this.page, expectedCity);
    const [submitted] = await Promise.all([
      this.page.waitForRequest(request =>
        request.isNavigationRequest() && new URL(request.url()).pathname.includes('searchresults')),
      this.click(this.page.getByRole('button', { name: 'Search', exact: true })),
    ]);
    const search = new URL(submitted.url());
    const response = await submitted.response();
    const destination = new URL(this.page.url());
    console.log(`Search in original tab: ${search.pathname} (HTTP ${response?.status()}) → ${destination.pathname}`);
    const params = search.searchParams;
    checkDestination(search);
    expect(params.get('ss')).toMatch(expectedCity);
    expect(params.get('group_adults')).toBe(String(party.adults));
    expect(params.get('travelling_with_pets') ?? '0').toBe(party.pets ? '1' : '0');
  }
}
