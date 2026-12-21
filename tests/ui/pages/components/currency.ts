import { expect } from '@playwright/test';
import { BasePage } from '../basepage';

export class CurrencyDialog extends BasePage {
  private readonly trigger = this.page.getByTestId('header-currency-picker-trigger');

  async select({ name, code }: { name: string; code: string }) {
    const option = this.page.getByRole('button', { name: new RegExp(`${name} ${code}`, 'i') }).first();
    await this.openPanel(this.trigger, option);
    await this.click(option);
    await this.expectCode(code);
  }

  async expectCode(code: string) {
    await expect(this.trigger).toContainText(code, { timeout: 35_000 });
  }
}
