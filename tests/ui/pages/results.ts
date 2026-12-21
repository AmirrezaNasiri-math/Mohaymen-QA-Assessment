import { registerOverlays } from './components/overlays';
import { expect, Page } from '@playwright/test';
import { BasePage } from './basepage';

const resultsPath = /^\/searchresults(?:\.[a-z-]+)?\.html\/?$/i;

export class ResultsPage extends BasePage {
  private readonly cards = this.page.getByTestId('property-card');
  private selected?: { page: Page; name: string; resultsPath: string };

  async expectProperties(count: number, city: RegExp, currencyCode: string) {
    const path = new URL(this.page.url()).pathname;
    await expect(this.cards.nth(count - 1),
      `Search landed on ${path}. Expected ${count} property cards before clicking See availability.`
    ).toBeVisible({ timeout: 30_000 });
    await expect(this.page).toHaveURL(url => resultsPath.test(url.pathname));
    await expect(this.page.locator('input[name="ss"]').first()).toHaveValue(city);
    await expect(this.page.getByTestId('header-currency-picker-trigger')).toContainText(currencyCode);
  }

  async openAvailability(position: number) {
    const card = this.cards.nth(position - 1);
    const name = (await card.getByTestId('title').innerText()).trim();
    const link = card.getByText(/^see availability$/i);
    const path = new URL(this.page.url()).pathname;
    const [property] = await Promise.all([
      this.page.waitForEvent('popup', { timeout: 30_000 }),
      this.click(link),
    ]);
    await registerOverlays(property);
    this.selected = { page: property, name, resultsPath: path };
  }

  async expectSelectedProperty() {
    if (!this.selected) throw new Error('No property was selected');
    const { page, name, resultsPath } = this.selected;
    await expect(page.getByRole('heading', { name, exact: true }).first(),
      `The new tab must identify the selected property: ${name}`
    ).toBeVisible({ timeout: 30_000 });
    await expect(this.page).toHaveURL(url => url.pathname === resultsPath);
    await expect(this.cards.first()).toBeVisible();
    console.log(`See availability: original tab ${resultsPath}, new tab ${new URL(page.url()).pathname}`);
  }
}
