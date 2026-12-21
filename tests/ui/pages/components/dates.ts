import { expect } from '@playwright/test';
import { BasePage } from '../basepage';

export class DatePickerDialog extends BasePage {
  async selectFlexibleStay(duration: string) {
    const tab = this.page.getByRole('tab', { name: /I.m flexible/i });
    await this.openPanel(this.page.getByTestId('searchbox-dates-container'), tab);
    await this.click(tab);
    await this.click(this.page.getByText(duration, { exact: true }));
    await expect(this.page.getByRole('radio', { name: duration })).toBeChecked();
    const current = await this.page.evaluate(() => new Date().toLocaleDateString('en-US', {
      month: 'short', year: 'numeric',
    }));
    const month = this.page.getByTestId('flexible-dates-month').filter({ hasText: current.replace(' ', '') });
    const checkbox = month.getByRole('checkbox');
    if (!(await checkbox.isChecked())) await this.click(month);
    await expect(checkbox).toBeChecked();
    await this.click(this.page.getByRole('button', { name: 'Select dates', exact: true }));
    await expect(tab).toBeHidden();
  }
}
