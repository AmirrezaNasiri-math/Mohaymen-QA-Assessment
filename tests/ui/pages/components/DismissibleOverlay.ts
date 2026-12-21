import type { Locator, Page } from '@playwright/test';

export abstract class DismissibleOverlay {
  protected abstract readonly close: Locator;

  constructor(protected readonly page: Page) {}

  async registerHandler() {
    await this.page.addLocatorHandler(this.close, async button => {
      try {
        await button.click({ timeout: 2500 });
      } catch (error) {
        // Another overlay can disappear while Playwright is trying to dismiss it.
        if (await button.isVisible()) throw error;
      }
    });
  }
}
