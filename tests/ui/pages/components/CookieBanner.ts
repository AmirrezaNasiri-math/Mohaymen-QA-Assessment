import { DismissibleOverlay } from './DismissibleOverlay';

export class CookieBanner extends DismissibleOverlay {
  protected readonly close = this.page.locator('#onetrust-reject-all-handler');
}
