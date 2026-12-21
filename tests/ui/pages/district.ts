import { expect } from '@playwright/test';
import { BasePage } from './basepage';

export class DistrictPage extends BasePage {
  private readonly cards = this.page.getByTestId('card').filter({
    has: this.page.getByRole('link', { name: 'Check availability' }),
  });
  private expectedHotel?: string;
  private requestedHotel?: string;

  async open(path: string, district: string) {
    await this.page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(this.page.getByRole('heading', { name: `Featured hotels in ${district}` }))
      .toBeVisible({ timeout: 40_000 });
  }

  async checkAvailability(position: number) {
    const card = this.cards.nth(position - 1);
    const link = card.getByRole('link', { name: 'Check availability' });
    // Booking can render a bare search URL before attaching the hotel ID.
    await expect(link).toHaveAttribute('href', /[?&]highlighted_hotels=\d+(?:[&#]|$)/);
    const target = new URL(await link.evaluate(a => (a as HTMLAnchorElement).href));
    this.expectedHotel = target.searchParams.get('highlighted_hotels') ?? undefined;
    expect(this.expectedHotel).toMatch(/^\d+$/);
    const [request] = await Promise.all([
      this.page.waitForRequest(r => r.isNavigationRequest() && new URL(r.url()).pathname === target.pathname),
      this.click(link),
    ]);
    this.requestedHotel = new URL(request.url()).searchParams.get('highlighted_hotels') ?? undefined;
  }

  expectMatchingHotel() {
    expect(this.requestedHotel).toBe(this.expectedHotel);
  }
}
