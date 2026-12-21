import { expect } from '@playwright/test';
import { BasePage } from '../basepage';

export type Party = { adults: number; pets: boolean };

export class OccupancyDialog extends BasePage {
  private readonly guests = this.page.getByTestId('occupancy-config');
  private readonly done = this.page.getByRole('button', { name: 'Done', exact: true });
  private readonly adults = this.page.getByRole('slider', { name: 'Adults' });
  // Booking marks the visible stepper buttons aria-hidden and exposes the slider to screen readers.
  private readonly adultButtons = this.adults.locator('..').locator(':scope > button');
  private readonly pets = this.page.getByRole('switch', { name: /with pets/i });

  private readonly petsLabel = this.page.locator('label[for="pets"]');

  private async withPanel(action: () => Promise<void>) {
    // Dismissing an overlay can act as an outside click and close this panel.
    // Retry only when the panel actually closed. Keep verification read-only.
    for (let attempt = 0; ; attempt++) {
      await this.openPanel(this.guests, this.done);
      try {
        await action();
        await this.done.click({ timeout: 4000 });
        return;
      } catch (error) {
        if (attempt >= 2 || this.page.isClosed() || await this.done.isVisible()) throw error;
      }
    }
  }

  private async setAdults(target: number) {
    const current = Number(await this.adults.inputValue({ timeout: 4000 }));
    const steps = Math.abs(target - current);
    if (!Number.isInteger(steps) || steps > 30) {
      throw new Error(`Unexpected adult count change from ${current} to ${target}`);
    }

    if (steps > 0) {
      await expect(this.adultButtons).toHaveCount(2, { timeout: 4000 });
      const direction = target > current ? 1 : -1;
      const button = direction === 1 ? this.adultButtons.last() : this.adultButtons.first();
      for (let step = 1; step <= steps; step++) {
        await button.click({ timeout: 4000 });
        const expected = current + direction * step;
        await expect(this.adults).toHaveValue(String(expected), { timeout: 4000 });
      }
    }
    await expect(this.adults).toHaveValue(String(target), { timeout: 4000 });
    await expect(this.adults).toHaveAttribute('aria-valuenow', String(target), { timeout: 4000 });
  }

  async configure({ adults: count, pets }: Party) {
    await this.withPanel(async () => {
      await this.setAdults(count);
      if ((await this.pets.isChecked({ timeout: 4000 })) !== pets) {
        await this.petsLabel.click({ timeout: 4000 });
      }
      await expect(this.pets).toBeChecked({ checked: pets, timeout: 4000 });
    });
    const noun = count === 1 ? 'adult' : 'adults';
    await expect(this.guests).toContainText(new RegExp(`\\b${count}\\s+${noun}\\b`, 'i'));
  }

  async expectParty({ adults: count, pets }: Party) {
    await this.withPanel(async () => {
      await expect(this.adults).toHaveValue(String(count), { timeout: 4000 });
      await expect(this.pets).toBeChecked({ checked: pets, timeout: 4000 });
    });
  }
}
