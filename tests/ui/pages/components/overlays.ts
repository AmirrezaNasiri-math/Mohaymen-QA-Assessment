import type { Page } from '@playwright/test';
import { CookieBanner } from './CookieBanner';
import { SignInPopup } from './SignInPopup';

export async function registerOverlays(page: Page) {
  await new SignInPopup(page).registerHandler();
  await new CookieBanner(page).registerHandler();
}
