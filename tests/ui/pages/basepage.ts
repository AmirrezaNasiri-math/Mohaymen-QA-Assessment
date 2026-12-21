import { expect, Locator, Page } from '@playwright/test';

export abstract class BasePage {
  constructor(protected readonly page: Page) {}

  protected async click(control: Locator) {
    await control.click();
  }

  protected async openPanel(trigger: Locator, content: Locator) {
    // The server-rendered header can appear before its event handlers are ready.
    await expect(async () => {
      if (!(await content.isVisible())) await this.click(trigger);
      await expect(content).toBeVisible({ timeout: 3500 });
    }).toPass({ timeout: 30_000 });
  }
}
